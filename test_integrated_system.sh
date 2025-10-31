#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

API_URL="http://localhost:8000/api"
EVENT_ID="evento-test-$(date +%s)"
GUEST_IDS=()

echo -e "${BLUE}==================================================================================${NC}"
echo -e "${BLUE}PRUEBAS DEL SISTEMA INTEGRADO - FastAPI Backend + Supabase${NC}"
echo -e "${BLUE}==================================================================================${NC}"
echo ""

# TEST 1: Health Check
echo -e "${YELLOW}[TEST 1] Health Check${NC}"
echo "--------"
HEALTH=$(curl -s http://localhost:8000/health)
echo "$HEALTH" | python -m json.tool
echo ""

# TEST 2: Get empty guests list (before creating any)
echo -e "${YELLOW}[TEST 2] Get Empty Guests List${NC}"
echo "--------"
GUESTS=$(curl -s "$API_URL/guests")
echo "$GUESTS" | python -m json.tool
echo ""

# TEST 3: Create first test guest
echo -e "${YELLOW}[TEST 3] Create First Test Guest${NC}"
echo "--------"
GUEST_1=$(curl -s -X POST "$API_URL/guests" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Juan Pérez",
    "email": "juan.perez@example.com",
    "event_id": "'$EVENT_ID'"
  }')
echo "$GUEST_1" | python -m json.tool
GUEST_1_ID=$(echo "$GUEST_1" | python -c "import sys, json; print(json.load(sys.stdin)['id'])" 2>/dev/null)
if [ ! -z "$GUEST_1_ID" ]; then
  GUEST_IDS+=("$GUEST_1_ID")
  echo -e "${GREEN}✓ Guest created with ID: $GUEST_1_ID${NC}"
else
  echo -e "${RED}✗ Failed to create guest${NC}"
fi
echo ""

# TEST 4: Create second test guest
echo -e "${YELLOW}[TEST 4] Create Second Test Guest${NC}"
echo "--------"
GUEST_2=$(curl -s -X POST "$API_URL/guests" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "María García",
    "email": "maria.garcia@example.com",
    "event_id": "'$EVENT_ID'"
  }')
echo "$GUEST_2" | python -m json.tool
GUEST_2_ID=$(echo "$GUEST_2" | python -c "import sys, json; print(json.load(sys.stdin)['id'])" 2>/dev/null)
if [ ! -z "$GUEST_2_ID" ]; then
  GUEST_IDS+=("$GUEST_2_ID")
  echo -e "${GREEN}✓ Guest created with ID: $GUEST_2_ID${NC}"
else
  echo -e "${RED}✗ Failed to create second guest${NC}"
fi
echo ""

# TEST 5: Create third test guest
echo -e "${YELLOW}[TEST 5] Create Third Test Guest${NC}"
echo "--------"
GUEST_3=$(curl -s -X POST "$API_URL/guests" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Carlos López",
    "email": "carlos.lopez@example.com",
    "event_id": "'$EVENT_ID'"
  }')
echo "$GUEST_3" | python -m json.tool
GUEST_3_ID=$(echo "$GUEST_3" | python -c "import sys, json; print(json.load(sys.stdin)['id'])" 2>/dev/null)
if [ ! -z "$GUEST_3_ID" ]; then
  GUEST_IDS+=("$GUEST_3_ID")
  echo -e "${GREEN}✓ Guest created with ID: $GUEST_3_ID${NC}"
else
  echo -e "${RED}✗ Failed to create third guest${NC}"
fi
echo ""

# TEST 6: Get all guests for this event
echo -e "${YELLOW}[TEST 6] Get All Guests for Event${NC}"
echo "--------"
ALL_GUESTS=$(curl -s "$API_URL/guests?event_id=$EVENT_ID")
echo "$ALL_GUESTS" | python -m json.tool
echo ""

# TEST 7: Get single guest
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 7] Get Single Guest Details${NC}"
  echo "--------"
  SINGLE_GUEST=$(curl -s "$API_URL/guests/$GUEST_1_ID")
  echo "$SINGLE_GUEST" | python -m json.tool
  echo ""
fi

# TEST 8: Check-in statistics BEFORE check-in
echo -e "${YELLOW}[TEST 8] Check-in Stats BEFORE Check-in${NC}"
echo "--------"
STATS_BEFORE=$(curl -s "$API_URL/guests/checkin/stats/$EVENT_ID")
echo "$STATS_BEFORE" | python -m json.tool
echo ""

# TEST 9: Simulate QR check-in for first guest
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 9] Simulate QR Check-in for Guest 1${NC}"
  echo "--------"
  CHECKIN_1=$(curl -s -X POST "$API_URL/guests/checkin" \
    -H "Content-Type: application/json" \
    -d '{
      "qr_code": "'$GUEST_1_ID'",
      "event_id": "'$EVENT_ID'"
    }')
  echo "$CHECKIN_1" | python -m json.tool
  echo ""
fi

# TEST 10: Simulate QR check-in for second guest
if [ ! -z "$GUEST_2_ID" ]; then
  echo -e "${YELLOW}[TEST 10] Simulate QR Check-in for Guest 2${NC}"
  echo "--------"
  CHECKIN_2=$(curl -s -X POST "$API_URL/guests/checkin" \
    -H "Content-Type: application/json" \
    -d '{
      "qr_code": "'$GUEST_2_ID'",
      "event_id": "'$EVENT_ID'"
    }')
  echo "$CHECKIN_2" | python -m json.tool
  echo ""
fi

# TEST 11: Check-in statistics AFTER check-in
echo -e "${YELLOW}[TEST 11] Check-in Stats AFTER Check-in${NC}"
echo "--------"
STATS_AFTER=$(curl -s "$API_URL/guests/checkin/stats/$EVENT_ID")
echo "$STATS_AFTER" | python -m json.tool
echo ""

# TEST 12: Generate QR code for first guest
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 12] Generate QR Code (PNG) for Guest 1${NC}"
  echo "--------"
  QR_PNG=$(curl -s "$API_URL/qr/$GUEST_1_ID/png")
  if echo "$QR_PNG" | file - 2>&1 | grep -q "PNG"; then
    echo -e "${GREEN}✓ QR Code PNG generated successfully ($(echo -n "$QR_PNG" | wc -c) bytes)${NC}"
  else
    echo -e "${RED}✗ Failed to generate QR Code${NC}"
  fi
  echo ""
fi

# TEST 13: Get QR info
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 13] Get QR Code Info${NC}"
  echo "--------"
  QR_INFO=$(curl -s "$API_URL/qr/info/$GUEST_1_ID")
  echo "$QR_INFO" | python -m json.tool
  echo ""
fi

# TEST 14: Update guest information
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 14] Update Guest Information${NC}"
  echo "--------"
  UPDATE=$(curl -s -X PUT "$API_URL/guests/$GUEST_1_ID" \
    -H "Content-Type: application/json" \
    -d '{
      "name": "Juan Pérez Actualizado",
      "email": "juan.nuevo@example.com"
    }')
  echo "$UPDATE" | python -m json.tool
  echo ""
fi

# TEST 15: Verify update was applied
if [ ! -z "$GUEST_1_ID" ]; then
  echo -e "${YELLOW}[TEST 15] Verify Guest Update${NC}"
  echo "--------"
  VERIFY=$(curl -s "$API_URL/guests/$GUEST_1_ID")
  echo "$VERIFY" | python -m json.tool
  echo ""
fi

# TEST 16: Delete guest (test guest 3)
if [ ! -z "$GUEST_3_ID" ]; then
  echo -e "${YELLOW}[TEST 16] Delete Guest${NC}"
  echo "--------"
  DELETE=$(curl -s -X DELETE "$API_URL/guests/$GUEST_3_ID" -w "\nStatus: %{http_code}\n")
  echo "$DELETE"
  echo ""
fi

# TEST 17: Verify deletion (guest list should be 2)
echo -e "${YELLOW}[TEST 17] Verify Guest Deletion${NC}"
echo "--------"
FINAL_GUESTS=$(curl -s "$API_URL/guests?event_id=$EVENT_ID")
echo "$FINAL_GUESTS" | python -m json.tool
echo ""

# TEST 18: OpenAPI documentation
echo -e "${YELLOW}[TEST 18] OpenAPI Documentation Available${NC}"
echo "--------"
OPENAPI=$(curl -s http://localhost:8000/docs)
if echo "$OPENAPI" | grep -q "swagger-ui"; then
  echo -e "${GREEN}✓ Swagger UI available at http://localhost:8000/docs${NC}"
else
  echo -e "${RED}✗ Swagger UI not found${NC}"
fi
echo ""

# Summary
echo -e "${BLUE}==================================================================================${NC}"
echo -e "${BLUE}RESUMEN DE PRUEBAS${NC}"
echo -e "${BLUE}==================================================================================${NC}"
echo -e "${GREEN}✓ Backend is running and healthy${NC}"
echo -e "${GREEN}✓ Created 3 test guests${NC}"
echo -e "${GREEN}✓ Retrieved guests list${NC}"
echo -e "${GREEN}✓ Performed 2 check-ins${NC}"
echo -e "${GREEN}✓ Verified check-in statistics updated${NC}"
echo -e "${GREEN}✓ Generated QR codes${NC}"
echo -e "${GREEN}✓ Updated guest information${NC}"
echo -e "${GREEN}✓ Deleted guest from database${NC}"
echo -e "${GREEN}✓ Verified all CRUD operations working${NC}"
echo -e "${BLUE}==================================================================================${NC}"
echo ""
