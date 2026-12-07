package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

type app struct {
	db    *pgxpool.Pool
	cache *redis.Client
}

func main() {
	ctx := context.Background()

	// Resolve database connection parameters
	dbHost := env("PGHOST", "localhost")
	dbPort := env("PGPORT", "5432")
	dbUser := env("PGUSER", "insurance")
	dbPass := env("PGPASSWORD", "40045355insurace")
	dbName := env("PGDATABASE", "insurance")
	dbSSL := env("PGSSLMODE", "disable")

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = fmt.Sprintf(
			"postgres://%s:%s@%s:%s/%s?sslmode=%s",
			dbUser, dbPass, dbHost, dbPort, dbName, dbSSL,
		)
	}

	// Ensure the target database exists before connecting to it.
	// The insurance-postgres container only auto-creates POSTGRES_DB on
	// initial volume initialization; if the volume already existed, the
	// database may be missing, causing the service to crash-loop.
	if err := ensureDatabaseExists(ctx, dbHost, dbPort, dbUser, dbPass, dbName, dbSSL); err != nil {
		log.Fatalf("failed to ensure database %q exists: %v", dbName, err)
	}

	poolConfig, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		log.Fatal(err)
	}
	poolConfig.ConnConfig.RuntimeParams["timezone"] = "UTC"

	db, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	connected := false
	for i := 0; i < 20; i++ {
		if db.Ping(ctx) == nil {
			connected = true
			break
		}
		time.Sleep(time.Second)
	}
	if !connected {
		log.Fatal("could not connect to PostgreSQL")
	}
	if err := migrate(ctx, db); err != nil {
		log.Fatal(err)
	}

	var cache *redis.Client
	if address := os.Getenv("REDIS_ADDR"); address != "" {
		cache = redis.NewClient(&redis.Options{
			Addr:     address,
			Password: os.Getenv("REDIS_PASSWORD"),
			DB:       0,
		})
		if err := cache.Ping(ctx).Err(); err != nil {
			log.Printf("insurance Redis cache unavailable, continuing without cache: %v", err)
			_ = cache.Close()
			cache = nil
		}
	}

	a := &app{db: db, cache: cache}
	if cache != nil {
		defer cache.Close()
	}

	// Start automated background cron for monthly payment link reminders
	a.startMonthlyReminderCron(ctx)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		if err := db.Ping(r.Context()); err != nil {
			write(w, 503, map[string]any{"status": "unhealthy"})
			return
		}
		write(w, 200, map[string]any{"status": "ok", "database": "postgres"})
	})
	mux.HandleFunc("POST /insurance/applications", a.createPolicy)
	mux.HandleFunc("POST /insurance/claims", a.createClaim)
	mux.Handle("POST /insurance/cover-check", a.cacheFor(15*time.Second, a.coverCheck))
	mux.Handle("POST /insurance/claim-track", a.cacheFor(10*time.Second, a.claimTrack))
	mux.Handle("GET /insurance/policies", a.cacheFor(30*time.Second, a.listPolicies))
	mux.Handle("GET /insurance/policies/{policyNumber}", a.cacheFor(30*time.Second, a.getPolicy))
	mux.Handle("GET /insurance/claims", a.cacheFor(10*time.Second, a.listClaims))
	mux.Handle("GET /insurance/claims/{claimId}", a.cacheFor(10*time.Second, a.claimDetail))
	mux.Handle("GET /insurance/analytics", a.cacheFor(30*time.Second, a.analytics))
	mux.HandleFunc("PATCH /insurance/claims/{claimId}/status", a.updateClaim)
	mux.HandleFunc("POST /insurance/claims/{claimId}/disburse", a.disburseClaim)
	mux.Handle("GET /insurance/stats", a.cacheFor(15*time.Second, a.stats))
	mux.HandleFunc("GET /insurance/payment-links/{code}", a.getPaymentLink)
	mux.HandleFunc("POST /insurance/payments/stk-push", a.stkPush)
	mux.HandleFunc("POST /insurance/payments/callback", a.paymentCallback)
	mux.Handle("GET /insurance/payments", a.cacheFor(10*time.Second, a.listPayments))
	mux.HandleFunc("GET /insurance/payments/{reference}", a.paymentStatus)
	mux.HandleFunc("POST /insurance/policies/{policyNumber}/send-sms", a.sendPolicySMS)
	mux.HandleFunc("POST /insurance/send-monthly-reminders", a.sendMonthlyReminders)
	mux.HandleFunc("POST /insurance/send-sms", a.sendDirectSMS)

	addr := ":" + env("PORT", "5050")
	log.Printf("insurance service listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, cors(a.invalidateAfter(mux))))
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

// ensureDatabaseExists connects to the default "postgres" database and creates
// the target database if it does not already exist. This makes the insurance
// service self-provisioning: it works whether or not the postgres container
// auto-created the database during initial volume initialization.
func ensureDatabaseExists(ctx context.Context, host, port, user, password, dbName, sslMode string) error {
	adminDSN := fmt.Sprintf("postgres://%s:%s@%s:%s/postgres?sslmode=%s", user, password, host, port, sslMode)
	adminConfig, err := pgxpool.ParseConfig(adminDSN)
	if err != nil {
		return fmt.Errorf("parse admin DSN: %w", err)
	}
	adminConfig.ConnConfig.RuntimeParams["timezone"] = "UTC"

	adminPool, err := pgxpool.NewWithConfig(ctx, adminConfig)
	if err != nil {
		return fmt.Errorf("create admin pool: %w", err)
	}
	defer adminPool.Close()

	// Wait for the postgres server to be ready
	for i := 0; i < 30; i++ {
		if err := adminPool.Ping(ctx); err == nil {
			break
		}
		time.Sleep(time.Second)
	}
	if err := adminPool.Ping(ctx); err != nil {
		return fmt.Errorf("ping admin database: %w", err)
	}

	// Check if the target database exists
	var exists bool
	err = adminPool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1)", dbName).Scan(&exists)
	if err != nil {
		return fmt.Errorf("check database existence: %w", err)
	}

	if exists {
		log.Printf("database %q already exists", dbName)
		return nil
	}

	// CREATE DATABASE cannot run inside a transaction; pgxpool Exec autocommit
	// each statement, so this is safe.
	_, err = adminPool.Exec(ctx, fmt.Sprintf("CREATE DATABASE %s", pgx.Identifier{dbName}.Sanitize()))
	if err != nil {
		return fmt.Errorf("create database: %w", err)
	}
	log.Printf("database %q created successfully", dbName)
	return nil
}