package db

import (
	"fmt"
	"strings"

	"github.com/go-mpesa-integration/config"
	"github.com/sirupsen/logrus"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func Init(config *config.EnvCofig, DBMigrator func(db *gorm.DB) error) *gorm.DB {
	for key, value := range map[string]string{
		"DB_HOST":     config.DBHost,
		"DB_PORT":     config.DBPort,
		"DB_USER":     config.DBUser,
		"DB_PASSWORD": config.DBPassword,
		"DB_NAME":     config.DBName,
	} {
		if strings.TrimSpace(value) == "" {
			logrus.Fatalf("Missing required database setting %s", key)
		}
	}

	dsn := fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=UTC",
		config.DBUser, config.DBPassword, config.DBHost, config.DBPort, config.DBName,
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		logrus.Fatalf("Failed to connect to database: %s", err)
	}
	logrus.Info("Database connection established successfully")

	if err := DBMigrator(db); err != nil {
		logrus.Fatalf("Failed to run migrations: %s", err)
	}
	logrus.Info("Migrations run successfully")
	return db
}
