package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

type Handler struct {
	Client *HostPinnacleClient
}

func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, X-Tenant-Slug")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func main() {
	if err := godotenv.Load(); err != nil {
		_ = godotenv.Load("../.env")
	}
	apiKey := strings.TrimSpace(os.Getenv("HOSTPINNACLE_API_KEY"))
	userID := strings.TrimSpace(os.Getenv("HOSTPINNACLE_USER_ID"))
	password := os.Getenv("HOSTPINNACLE_PASSWORD")
	senderID := strings.TrimSpace(os.Getenv("HOSTPINNACLE_SENDER_ID"))
	endpoint := strings.TrimSpace(os.Getenv("HOSTPINNACLE_API_URL"))
	var client *HostPinnacleClient
	if apiKey != "" || (userID != "" && password != "") {
		client = NewHostPinnacleClient(apiKey, userID, password, senderID, endpoint)
	} else {
		log.Print("HostPinnacle credentials are not configured; SMS requests will be simulated")
	}

	handler := Handler{Client: client}

	r := gin.Default()
	r.Use(corsMiddleware())

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "sms-service", "provider": "hostpinnacle"})
	})
	r.POST("/send-sms", handler.sendSMS)
	r.POST("/send-sms-batch", handler.sendSMSBatch)
	r.POST("/send-monthly-reminders", handler.sendMonthlyReminders)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("SMS service running on port %s", port)
	r.Run(":" + port)
}

type SMSRequestBody struct {
	Recipient string `json:"recipient"`
	Phone     string `json:"phone"`
	Message   string `json:"message" binding:"required"`
}

func (h *Handler) sendSMS(c *gin.Context) {
	var reqBody SMSRequestBody
	if err := c.ShouldBindJSON(&reqBody); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid request body", "details": err.Error(),
		})
		return
	}
	targetPhone := strings.TrimSpace(reqBody.Recipient)
	if targetPhone == "" {
		targetPhone = strings.TrimSpace(reqBody.Phone)
	}
	if targetPhone == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "recipient or phone number is required"})
		return
	}

	if h.Client == nil {
		log.Printf("[MOCK SMS] To: %s | Message: %s", targetPhone, reqBody.Message)
		c.JSON(http.StatusOK, gin.H{"status": "simulated", "number": targetPhone})
		return
	}

	resp, err := h.Client.SendSMS(c.Request.Context(), targetPhone, reqBody.Message)
	if err != nil {
		log.Printf("[SMS ERROR] Failed to send to %s: %v", targetPhone, err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to send SMS", "details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, resp)
}

type SMSBatchRequestBody struct {
	Recipients []string `json:"recipients" binding:"required"`
	Message    string   `json:"message" binding:"required"`
}

func (h *Handler) sendSMSBatch(c *gin.Context) {
	var reqBody SMSBatchRequestBody
	if err := c.ShouldBindJSON(&reqBody); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid request body", "details": err.Error(),
		})
		return
	}
	if len(reqBody.Recipients) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "at least one recipient is required"})
		return
	}
	if strings.TrimSpace(reqBody.Message) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "message is required"})
		return
	}

	if h.Client == nil {
		log.Printf("[MOCK SMS BATCH] To: %v | Message: %s", reqBody.Recipients, reqBody.Message)
		c.JSON(http.StatusOK, gin.H{"status": "simulated", "numbers": reqBody.Recipients, "count": len(reqBody.Recipients)})
		return
	}

	resp, err := h.Client.SendSMSBatch(c.Request.Context(), reqBody.Recipients, reqBody.Message)
	if err != nil {
		log.Printf("[SMS BATCH ERROR] Failed to send to %v: %v", reqBody.Recipients, err)
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to send batch SMS",
			"details": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":   "sent",
		"count":    len(reqBody.Recipients),
		"recipients": reqBody.Recipients,
		"data":     resp,
	})
}

type ReminderItem struct {
	Phone        string  `json:"phone"`
	FullName     string  `json:"fullName"`
	PolicyNumber string  `json:"policyNumber"`
	PaymentLink  string  `json:"paymentLink"`
	Premium      float64 `json:"premium"`
	CustomText   string  `json:"customText"`
}

func (h *Handler) sendMonthlyReminders(c *gin.Context) {
	type batchRequest struct {
		Reminders []ReminderItem `json:"reminders" binding:"required"`
	}
	var req batchRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid batch request body", "details": err.Error()})
		return
	}

	results := make([]gin.H, 0, len(req.Reminders))
	sentCount := 0

	for _, item := range req.Reminders {
		phone := strings.TrimSpace(item.Phone)
		if phone == "" {
			continue
		}
		msg := item.CustomText
		if msg == "" {
			msg = fmt.Sprintf("Montenzuma Monalisa Funeral Home: Dear %s, your monthly Amani Cover premium of KES %.0f for policy %s is due. Pay securely via M-Pesa: %s. Call (020) 2346928 for help.",
				item.FullName, item.Premium, item.PolicyNumber, item.PaymentLink)
		}

		if h.Client == nil {
			log.Printf("[MOCK MONTHLY REMINDER] To %s: %s", phone, msg)
			results = append(results, gin.H{"phone": phone, "status": "simulated", "message": msg})
			sentCount++
			continue
		}

		resp, err := h.Client.SendSMS(context.Background(), phone, msg)
		if err != nil {
			results = append(results, gin.H{"phone": phone, "status": "error", "error": err.Error()})
		} else {
			results = append(results, gin.H{"phone": phone, "status": "sent", "data": resp})
			sentCount++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success":   true,
		"sentCount": sentCount,
		"total":     len(req.Reminders),
		"results":   results,
	})
}
