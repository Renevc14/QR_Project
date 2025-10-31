# Backend Architecture - QR Access Control System

## Overview

The FastAPI backend serves as a **complementary component** to Supabase Edge Functions. It does NOT duplicate functionality already provided by Edge Functions, but instead focuses on operations that require advanced processing capabilities: **QR code visualization and data export**.

## Architecture Principles

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                       │
│  - Displays UI                                              │
│  - Scans QR codes                                           │
│  - Shows real-time dashboard                               │
└────────┬─────────────────┬──────────────────┬───────────────┘
         │                 │                  │
         │ (Edge Func)     │ (Edge Func)      │ (Backend)
         ↓                 ↓                  ↓
    [generate-qr]    [checkin]      [QR/Export Endpoints]
         │                 │                  │
         └─────────────────┴──────────────────┴───────────────┐
                                                               │
                          Supabase Database                    │
                          (PostgreSQL)                         │
└──────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

### Supabase Edge Functions (Data Operations)
These serverless functions handle **data manipulation and business logic**:

- **`/functions/v1/generate-qr`**: Creates guests with unique QR codes
  - Input: Guest list with event_id, name, email
  - Output: Guests inserted into Supabase with generated QR codes
  - Processing: Generates unique identifier, inserts into database

- **`/functions/v1/checkin`**: Processes guest check-in
  - Input: Scanned QR code
  - Output: Guest marked as checked_in with timestamp
  - Processing: Validates guest, updates status, triggers Smartsheet sync

- **`/functions/v1/sync-smartsheet`**: Bidirectional sync with Smartsheet
  - Pull: Imports guest data from Smartsheet → Supabase
  - Push: Exports check-in status from Supabase → Smartsheet
  - Processing: Handles API authentication and data transformation

### FastAPI Backend (Content Generation & Export)
The backend handles **advanced content generation** that Edge Functions cannot efficiently provide:

#### QR Code Visualization (`/api/qr/`)
- **Endpoint**: `GET /api/qr/{qr_code}?format=png&size=300`
- **Purpose**: Generate visual QR code images for display and printing
- **Why Backend**:
  - Requires Segno library for efficient PNG/SVG generation
  - Edge Functions have limited library ecosystem
  - Supports flexible sizing and format options
- **Caching**: Results are cached in memory for performance

```bash
# Get PNG QR code
curl http://localhost:8000/api/qr/QR-ABC123XYZ789?format=png&size=300

# Get SVG QR code
curl http://localhost:8000/api/qr/QR-ABC123XYZ789?format=svg
```

#### Data Export (`/api/export/`)

**PDF Export** - `POST /api/export/pdf`
- Exports guest QR codes as formatted PDF document
- Uses ReportLab for PDF generation
- Supports custom titles and metadata
- Useful for event materials and documentation

**ZIP Export** - `POST /api/export/zip`
- Exports multiple QR code images as compressed archive
- Supports PNG or SVG format
- Batch processing for event materials
- Each guest gets individual image file

**CSV Export** - `POST /api/export/csv`
- Exports guest data and QR code information as CSV
- Useful for spreadsheet integration
- Headers: Número, Código QR, Evento ID, Nombre Evento, Fecha Generación, URL Check-in

**Batch Export** - `POST /api/export/batch`
- Combines multiple formats (PDF + ZIP + CSV) in single request
- Efficient for comprehensive data exports

## Why This Architecture?

### 1. **Separation of Concerns**
- **Edge Functions**: Fast, real-time data operations
- **Backend**: Advanced content generation and processing
- **Frontend**: User interaction and presentation

### 2. **Performance Optimization**
- Edge Functions execute in Supabase edge network (milliseconds)
- Backend handles CPU-intensive operations (image generation, PDF creation)
- Both can scale independently based on load

### 3. **Capabilities Alignment**
- Edge Functions excel at: CRUD operations, API calls, quick computations
- Backend excels at: Content generation, complex data formatting, file operations

### 4. **Future Extensibility**
- Easy to add: Image resizing, batch QR generation, advanced formatting
- Easy to remove: No tight coupling between systems

## API Endpoints Summary

### QR Services
```
GET  /api/qr/{qr_code}              - Generate QR image (PNG/SVG)
GET  /api/qr/info/{qr_code}         - Get QR metadata
POST /api/qr/generate               - Generate QR from data
GET  /api/qr/clear-cache            - Clear in-memory cache
```

### Export Services
```
POST /api/export/pdf                - Export to PDF
POST /api/export/zip                - Export to ZIP
POST /api/export/csv                - Export to CSV
POST /api/export/batch              - Export multiple formats
```

### System
```
GET  /                               - API info
GET  /health                         - Health check
GET  /docs                           - Swagger UI documentation
GET  /openapi.json                   - OpenAPI specification
```

## Integration with Frontend

### Frontend Use Cases

**QR Code Display**
```typescript
// Display QR code for a guest
<img src="http://localhost:8000/api/qr/{guest_qr_code}?format=png&size=300" />
```

**Export Guest List**
```typescript
// Export all guests to PDF
const response = await fetch('http://localhost:8000/api/export/pdf', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    event_id: 'evento-001',
    qr_codes: [qr1, qr2, qr3],
    title: 'Event Materials - November 2024'
  })
});
```

**Frontend Calls Edge Functions Directly**
```typescript
// Guest creation (Edge Function, NOT Backend)
await fetch(`${SUPABASE_URL}/functions/v1/generate-qr`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${ANON_KEY}` },
  body: JSON.stringify({ event_id, guests })
});

// Check-in (Edge Function, NOT Backend)
await fetch(`${SUPABASE_URL}/functions/v1/checkin`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${ANON_KEY}` },
  body: JSON.stringify({ qr_code })
});
```

## Configuration

Backend settings (in `config.py`):

```python
# QR Generation
qr_size: int = 300              # Pixel size
qr_margin: int = 2              # Border width
qr_error_correction: str = "H"  # Error correction level (L,M,Q,H)

# Export
max_export_size: int = 100      # Max QR codes per export
```

## Performance Characteristics

| Operation | Time | Memory | Notes |
|-----------|------|--------|-------|
| QR PNG (300px) | ~50ms | Cached | Cached after first generation |
| QR SVG | ~30ms | Cached | Vector format, smaller output |
| PDF Export (10 codes) | ~200ms | ~5MB | Includes layouts and metadata |
| ZIP Export (100 codes) | ~500ms | ~10MB | All images compressed |
| CSV Export | ~100ms | ~2MB | Streaming for large datasets |

## Development Notes

### No Guest CRUD Operations
The backend intentionally does NOT include:
- `POST /api/guests` - Create guest (handled by Edge Function)
- `GET /api/guests` - List guests (available from Supabase REST API)
- `PUT /api/guests/{id}` - Update guest (handled by Edge Function)
- `DELETE /api/guests/{id}` - Delete guest (handled by Edge Function)

This avoids duplication and keeps the system's single source of truth in Supabase.

### Why No Supabase SDK?
The backend uses HTTP REST API for Supabase instead of the official SDK because:
- SDK had permission issues on Windows development environment
- REST API is more lightweight and has fewer dependencies
- Direct HTTP is easier to debug and less prone to library issues

## Future Enhancements

Potential features that would belong in this backend:

- Image optimization and resizing
- Custom QR code styling (colors, logos)
- Advanced PDF templates
- Bulk QR code generation optimization
- Analytics dashboard
- Rate limiting and usage tracking
- Multi-format export bundles

---

**Last Updated**: October 30, 2024
**Architecture Version**: 1.0 (Complementary Model)
