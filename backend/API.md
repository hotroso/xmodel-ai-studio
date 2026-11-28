# DB Backend API Documentation

Base URL: `https://your-domain/`

## Authentication

Mọi request đều cần API key, truyền qua header hoặc query param:

```
apikey: YOUR_API_KEY          # header
?apikey=YOUR_API_KEY          # query param
```

## Multi-tenancy (Schema)

Dùng `x-schema` header hoặc `?schema=` để phân tách data giữa các tenant:

```
x-schema: my_app              # header
?schema=my_app                # query param
```

Mặc định: `default`

---

## Query Parameters chung

| Param | Mô tả | Ví dụ |
|-------|-------|-------|
| `_limit` | Số records trả về | `_limit=20` |
| `_offset` | Bỏ qua N records đầu | `_offset=40` |
| `_page` | Trang (1-based, dùng thay `_offset`) | `_page=3` |
| `_sort` | Sắp xếp, hỗ trợ nhiều field | `_sort=name:asc,created_at:desc` |
| `_fields` | Chỉ lấy các field cần thiết | `_fields=id,name,email` |
| `_search` | Full-text search (dùng kèm `_searchFields`) | `_search=iphone` |
| `_searchFields` | Các field để search | `_searchFields=name,description` |
| `_groupBy` | Group records theo field, lấy record mới nhất mỗi nhóm | `_groupBy=user_id` |
| `_latestBy` | Field dùng để xác định record mới nhất khi groupBy | `_latestBy=updated_at` |

### Filter operators

```
?field=value              # exact match
?field=gt:100             # >
?field=gte:100            # >=
?field=lt:100             # <
?field=lte:100            # <=
?field=ne:value           # !=
?field=like:keyword       # regex case-insensitive
?field=in:a,b,c           # trong danh sách
```

### Response headers

```
X-Total-Count: 150        # tổng số records (dùng cho pagination)
```

---

## CRUD

### GET /rest/v1/:table

Lấy danh sách records.

```http
GET /rest/v1/users?_limit=10&_page=1&status=active&_sort=name:asc
```

Response: `Array`
```json
[
  { "id": "abc123", "name": "John", "status": "active", "_created_at": "..." }
]
```

---

### GET /rest/v1/:table/:id

Lấy 1 record theo ID.

```http
GET /rest/v1/users/abc123
GET /rest/v1/users/abc123?_fields=id,name,email
```

Response: `Object` | `404`
```json
{ "id": "abc123", "name": "John", "email": "john@example.com" }
```

---

### POST /rest/v1/:table

Tạo record mới.

```http
POST /rest/v1/users
Content-Type: application/json

{ "name": "John", "email": "john@example.com" }
```

- Nếu không truyền `id`, server tự sinh
- Nếu truyền `id`, dùng id đó (409 nếu đã tồn tại)

Response: `201`
```json
{ "id": "abc123", "name": "John", "_created_at": "2024-01-01T00:00:00.000Z" }
```

---

### PATCH /rest/v1/:table

Update nhiều records theo filter.

```http
PATCH /rest/v1/users?status=inactive
Content-Type: application/json

{ "status": "active" }
```

- Bắt buộc phải có ít nhất 1 filter param
- Tự động set `_updated_at`
- Không thể update `_id`, `id`, `_created_at`, `_schema`

Response:
```json
{ "updated": 3 }
```

---

### DELETE /rest/v1/:table

Xóa nhiều records theo filter.

```http
DELETE /rest/v1/users?status=inactive
```

- Bắt buộc phải có ít nhất 1 filter param

Response:
```json
{ "deleted": 3 }
```

---

## Bulk Operations

### POST /rest/v1/bulk/:table/insert

Insert nhiều records cùng lúc. Tiếp tục khi gặp duplicate (partial success).

```http
POST /rest/v1/bulk/users/insert
Content-Type: application/json

{
  "items": [
    { "id": "u1", "name": "Alice" },
    { "id": "u2", "name": "Bob" }
  ]
}
```

Response: `201`
```json
{ "inserted": 2, "items": [...] }
```

---

### POST /rest/v1/bulk/:table/get

Lấy nhiều records theo danh sách ID.

```http
POST /rest/v1/bulk/users/get
Content-Type: application/json

{ "ids": ["u1", "u2", "u3"] }
```

Response: `Array`

---

### POST /rest/v1/bulk/:table/delete

Xóa nhiều records theo danh sách ID.

```http
POST /rest/v1/bulk/users/delete
Content-Type: application/json

{ "ids": ["u1", "u2"] }
```

Response:
```json
{ "deleted": 2 }
```

---

## Analytics

### GET /rest/v1/:table/_count

Đếm records. Hỗ trợ filter và groupBy.

```http
# Đếm tất cả
GET /rest/v1/orders/_count

# Đếm có filter
GET /rest/v1/orders/_count?status=paid

# Đếm theo nhóm
GET /rest/v1/orders/_count?_groupBy=status
```

Response (simple):
```json
{ "count": 42 }
```

Response (groupBy):
```json
{
  "field": "status",
  "groups": [
    { "value": "paid", "count": 30 },
    { "value": "pending", "count": 12 }
  ],
  "total": 42
}
```

---

### GET /rest/v1/:table/_distinct

Lấy danh sách giá trị unique của 1 field.

```http
GET /rest/v1/products/_distinct?field=category
GET /rest/v1/products/_distinct?field=brand&category=electronics
```

Response:
```json
{ "field": "category", "values": ["A", "B", "C"], "count": 3 }
```

---

### GET /rest/v1/:table/_stats

Thống kê số học (min/max/avg/sum/count) của 1 field.

```http
GET /rest/v1/orders/_stats?field=amount
GET /rest/v1/orders/_stats?field=amount&status=paid
```

Response:
```json
{ "count": 42, "sum": 8400, "avg": 200, "min": 50, "max": 500 }
```

---

## Image Upload

### POST /images

Upload ảnh lên CDN. Tự động dedup theo SHA256 hash.

```http
POST /images
Content-Type: multipart/form-data

file: <image file>
```

- Chỉ chấp nhận: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/bmp`
- Giới hạn: 10MB

Response: `201`
```json
{
  "id": "sha256hash",
  "filename": "photo.jpg",
  "size": 204800,
  "url": "https://cdn.example.com/ab/cd/hash.jpg"
}
```

Response (file đã tồn tại): `200`
```json
{
  "id": "sha256hash",
  "url": "https://cdn.example.com/ab/cd/hash.jpg",
  "deduplicated": true
}
```

---

## Health Check

```http
GET /health
```

Response:
```json
{ "status": "ok", "timestamp": "2024-01-01T00:00:00.000Z" }
```

---

## Error Responses

| Status | Mô tả |
|--------|-------|
| `400` | Bad request — thiếu param hoặc param không hợp lệ |
| `401` | Unauthorized — API key sai hoặc thiếu |
| `404` | Not found |
| `409` | Conflict — ID đã tồn tại |
| `429` | Too many requests — vượt rate limit (300 req/phút) |
| `500` | Internal server error |

```json
{ "error": "message mô tả lỗi" }
```

---

## Rate Limiting

- 300 requests/phút/IP (config qua env `RATE_LIMIT`)
- Áp dụng cho tất cả `/rest/v1/*`
- Header response: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`

---

## System Fields

Các field tự động được server quản lý, không nên ghi đè:

| Field | Mô tả |
|-------|-------|
| `_id` | MongoDB internal ID (= `id`) |
| `id` | Alias của `_id`, dùng cho frontend |
| `_schema` | Tenant schema |
| `_created_at` | ISO timestamp lúc tạo |
| `_updated_at` | ISO timestamp lúc update gần nhất |
