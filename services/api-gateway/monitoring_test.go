package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestMonitoringReportsLiveGatewayMetricsAndRequestLogs(t *testing.T) {
	const secret = "monitoring-test-secret"
	healthServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/health" {
			t.Errorf("health probe path = %q, want /health", r.URL.Path)
		}
		w.WriteHeader(http.StatusOK)
	}))
	
	defer healthServer.Close()

	target, err := url.Parse(healthServer.URL)
	if err != nil {
		t.Fatal(err)
	}
	gateway := &Gateway{
		config: Config{
			Environment: "test",
			JWTSecret:   []byte(secret),
			Services:    map[string]*url.URL{"deceased": target},
		},
		logger:         slog.New(slog.NewTextHandler(io.Discard, nil)),
		identity:       newIdentityCache(),
		identityClient: healthServer.Client(),
		limiters:       newRateLimiter(),
		startedAt:      time.Now().Add(-time.Minute),
		perService:     make(map[string]serviceRequestStats),
	}
	request := httptest.NewRequest(
		http.MethodGet,
		"/api/v1/restpoint/deceased/deceased-all?private=value",
		nil,
	)
	gateway.recordAPIRequest(request, http.StatusOK, 125*time.Millisecond)

	token := testToken(t, map[string]any{"userId": "admin-1", "role": "admin"}, []byte(secret))
	reportRequest := httptest.NewRequest(http.MethodGet, "/monitoring", nil)
	reportRequest.Header.Set("Authorization", "Bearer "+token)
	reportResponse := httptest.NewRecorder()
	gateway.ServeHTTP(reportResponse, reportRequest)
	if reportResponse.Code != http.StatusOK {
		t.Fatalf("monitoring status = %d, want 200: %s", reportResponse.Code, reportResponse.Body.String())
	}

	var report struct {
		Success bool `json:"success"`
		Data    struct {
			Summary struct {
				Total         uint64  `json:"total"`
				ServicesUp    int     `json:"servicesUp"`
				ServicesTotal int     `json:"servicesTotal"`
				AvgLatencyMS  float64 `json:"avgLatencyMs"`
			} `json:"summary"`
			Requests struct {
				PerService map[string]map[string]uint64 `json:"perService"`
			} `json:"requests"`
			Services []monitorServiceStatus `json:"services"`
			Series   []monitorSeriesPoint   `json:"series"`
			Logs     []monitorLogEntry      `json:"logs"`
		} `json:"data"`
	}
	if err := json.Unmarshal(reportResponse.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if !report.Success || report.Data.Summary.Total != 1 {
		t.Fatalf("report summary = %+v, want one recorded API request", report.Data.Summary)
	}
	if report.Data.Summary.ServicesUp != 1 || report.Data.Summary.ServicesTotal != 1 {
		t.Fatalf("service summary = %+v, want one healthy service", report.Data.Summary)
	}
	if report.Data.Summary.AvgLatencyMS != 125 {
		t.Fatalf("average latency = %vms, want 125ms", report.Data.Summary.AvgLatencyMS)
	}
	if report.Data.Requests.PerService["deceased"]["count"] != 1 {
		t.Fatalf("deceased request count = %+v, want 1", report.Data.Requests.PerService)
	}
	if len(report.Data.Series) != 1 || report.Data.Series[0].Total != 1 {
		t.Fatalf("series = %+v, want one sample with total 1", report.Data.Series)
	}
	if len(report.Data.Logs) != 1 || strings.Contains(report.Data.Logs[0].Path, "private") {
		t.Fatalf("request logs = %+v, expected query-free path", report.Data.Logs)
	}

	logRequest := httptest.NewRequest(
		http.MethodGet,
		"/monitoring/logs?service=deceased&level=INFO&contains=deceased-all",
		nil,
	)
	logRequest.Header.Set("Authorization", "Bearer "+token)
	logResponse := httptest.NewRecorder()
	gateway.ServeHTTP(logResponse, logRequest)
	if logResponse.Code != http.StatusOK {
		t.Fatalf("request-log status = %d, want 200: %s", logResponse.Code, logResponse.Body.String())
	}
	var logReport struct {
		Data struct {
			Available bool `json:"available"`
			Total     int  `json:"total"`
		} `json:"data"`
	}
	if err := json.Unmarshal(logResponse.Body.Bytes(), &logReport); err != nil {
		t.Fatal(err)
	}
	if !logReport.Data.Available || logReport.Data.Total != 1 {
		t.Fatalf("request-log report = %+v, want one matching entry", logReport.Data)
	}
}

func TestMonitoringRequiresAdministrator(t *testing.T) {
	const secret = "monitoring-test-secret"
	gateway := &Gateway{
		config: Config{
			JWTSecret: []byte(secret),
		},
		logger:   slog.New(slog.NewTextHandler(io.Discard, nil)),
		identity: newIdentityCache(),
	}

	unauthenticated := httptest.NewRecorder()
	gateway.ServeHTTP(unauthenticated, httptest.NewRequest(http.MethodGet, "/monitoring", nil))
	if unauthenticated.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated status = %d, want 401", unauthenticated.Code)
	}

	staffToken := testToken(t, map[string]any{"userId": "staff-1", "role": "staff"}, []byte(secret))
	staffRequest := httptest.NewRequest(http.MethodGet, "/monitoring", nil)
	staffRequest.Header.Set("Authorization", "Bearer "+staffToken)
	forbidden := httptest.NewRecorder()
	gateway.ServeHTTP(forbidden, staffRequest)
	if forbidden.Code != http.StatusForbidden {
		t.Fatalf("staff status = %d, want 403", forbidden.Code)
	}
}

func TestMaintenanceModeCanBeToggled(t *testing.T) {
	const secret = "maintenance-toggle-test-secret"
	gateway := &Gateway{
		config: Config{JWTSecret: []byte(secret)},
		logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		identity: newIdentityCache(),
	}
	adminToken := testToken(t, map[string]any{"userId": "admin-1", "role": "admin"}, []byte(secret))

	post := func(enabled bool, reason string) *httptest.ResponseRecorder {
		body := fmt.Sprintf(`{"enabled":%v,"reason":%q}`, enabled, reason)
		req := httptest.NewRequest(http.MethodPost, "/monitoring/maintenance", strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+adminToken)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		gateway.ServeHTTP(rec, req)
		return rec
	}

	enabled := post(true, "scheduled database maintenance")
	if enabled.Code != http.StatusOK {
		t.Fatalf("enable maintenance status = %d, want 200: %s", enabled.Code, enabled.Body.String())
	}
	var on struct {
		Success bool `json:"success"`
		Data    struct {
			Enabled bool   `json:"enabled"`
			Reason  string `json:"reason"`
			UpdatedBy string `json:"updatedBy"`
		} `json:"data"`
	}
	if err := json.Unmarshal(enabled.Body.Bytes(), &on); err != nil {
		t.Fatal(err)
	}
	if !on.Success || !on.Data.Enabled || on.Data.Reason != "scheduled database maintenance" || on.Data.UpdatedBy != "admin-1" {
		t.Fatalf("maintenance on = %+v, want enabled with reason and admin-1", on.Data)
	}

	// The monitoring report must reflect maintenance mode.
	reportReq := httptest.NewRequest(http.MethodGet, "/monitoring", nil)
	reportReq.Header.Set("Authorization", "Bearer "+adminToken)
	reportRec := httptest.NewRecorder()
	gateway.ServeHTTP(reportRec, reportReq)
	if reportRec.Code != http.StatusOK {
		t.Fatalf("monitoring report status = %d, want 200", reportRec.Code)
	}
	var report struct {
		Data struct {
			MaintenanceMode struct {
				Enabled bool `json:"enabled"`
			} `json:"maintenanceMode"`
		} `json:"data"`
	}
	if err := json.Unmarshal(reportRec.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if !report.Data.MaintenanceMode.Enabled {
		t.Fatalf("monitoring report maintenanceMode.enabled = %v, want true", report.Data.MaintenanceMode.Enabled)
	}

	off := post(false, "")
	if off.Code != http.StatusOK {
		t.Fatalf("disable maintenance status = %d, want 200: %s", off.Code, off.Body.String())
	}
	var offState struct {
		Success bool `json:"success"`
		Data    struct {
			Enabled bool `json:"enabled"`
		} `json:"data"`
	}
	if err := json.Unmarshal(off.Body.Bytes(), &offState); err != nil {
		t.Fatal(err)
	}
	if offState.Data.Enabled {
		t.Fatalf("maintenance off = %+v, want disabled", offState.Data)
	}
}

func TestMaintenanceModeRequiresAdministrator(t *testing.T) {
	const secret = "maintenance-admin-test-secret"
	gateway := &Gateway{
		config: Config{JWTSecret: []byte(secret)},
		logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		identity: newIdentityCache(),
	}
	body := strings.NewReader(`{"enabled":true}`)

	unauthenticated := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/monitoring/maintenance", body)
	req.Header.Set("Content-Type", "application/json")
	gateway.ServeHTTP(unauthenticated, req)
	if unauthenticated.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated status = %d, want 401", unauthenticated.Code)
	}

	staffToken := testToken(t, map[string]any{"userId": "staff-1", "role": "staff"}, []byte(secret))
	staffReq := httptest.NewRequest(http.MethodPost, "/monitoring/maintenance", body)
	staffReq.Header.Set("Authorization", "Bearer "+staffToken)
	staffReq.Header.Set("Content-Type", "application/json")
	staffRec := httptest.NewRecorder()
	gateway.ServeHTTP(staffRec, staffReq)
	if staffRec.Code != http.StatusForbidden {
		t.Fatalf("staff status = %d, want 403", staffRec.Code)
	}
}

func TestMaintenanceModeBlocksNonMonitoringRequests(t *testing.T) {
	const secret = "maintenance-block-test-secret"
	gateway := &Gateway{
		config: Config{JWTSecret: []byte(secret)},
		logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		identity: newIdentityCache(),
		maintenanceMode: true,
	}

	// Health probes still work during maintenance.
	health := httptest.NewRequest(http.MethodGet, "/health", nil)
	healthRec := httptest.NewRecorder()
	gateway.ServeHTTP(healthRec, health)
	if healthRec.Code != http.StatusOK {
		t.Fatalf("health status = %d, want 200", healthRec.Code)
	}

	// The monitor itself still works during maintenance (GET /monitoring).
	adminToken := testToken(t, map[string]any{"userId": "admin-1", "role": "admin"}, []byte(secret))
	monitor := httptest.NewRequest(http.MethodGet, "/monitoring", nil)
	monitor.Header.Set("Authorization", "Bearer "+adminToken)
	monitorRec := httptest.NewRecorder()
	gateway.ServeHTTP(monitorRec, monitor)
	if monitorRec.Code != http.StatusOK {
		t.Fatalf("monitoring status = %d, want 200", monitorRec.Code)
	}

	// Regular API traffic is rejected with 503.
	api := httptest.NewRequest(http.MethodPost, "/api/v1/restpoint/deceased/records", nil)
	apiRec := httptest.NewRecorder()
	gateway.ServeHTTP(apiRec, api)
	if apiRec.Code != http.StatusServiceUnavailable {
		t.Fatalf("api status = %d, want 503", apiRec.Code)
	}
}
