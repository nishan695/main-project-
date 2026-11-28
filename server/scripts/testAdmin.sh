#!/usr/bin/env bash
set -euo pipefail

# Login as admin and obtain JWT token
login_response=$(curl -s -X POST -H "Content-Type: application/json" -d '{"email":"admin@test.com","password":"AdminPass123"}' http://localhost:4000/api/auth/login)
TOKEN=$(echo "$login_response" | grep -o "\"token\":\s*\"[^\"]*\"" | cut -d '"' -f4)
if [ -z "$TOKEN" ]; then echo "Failed to obtain admin token"; exit 1; fi

echo "Admin token obtained"

# Helper function for authenticated requests
auth_curl() {
  curl -s -H "Authorization: Bearer $TOKEN" "$@"
}

# 1. List courses
list_resp=$(auth_curl http://localhost:4000/api/admin/courses)
echo "List courses response: $list_resp"

# 2. Create a new course (use instructorId=2 which should be an INSTRUCTOR in your DB)
CODE="COURSE$(date +%s)"
create_resp=$(auth_curl -X POST -H "Content-Type: application/json" -d "{\"title\":\"Test Course\",\"code\":\"$CODE\",\"instructorId\":4}" http://localhost:4000/api/admin/courses)
echo "Create course response: $create_resp"
COURSE_ID=$(echo "$create_resp" | grep -o "\"id\":\s*[0-9]*" | grep -o "[0-9]*" | head -n1)
if [ -z "$COURSE_ID" ]; then echo "Failed to create course"; exit 1; fi

echo "Created course ID: $COURSE_ID"

# 3. Get the created course
get_resp=$(auth_curl http://localhost:4000/api/admin/courses/$COURSE_ID)
echo "Get course response: $get_resp"

# 4. Update course title
update_resp=$(auth_curl -X PATCH -H "Content-Type: application/json" -d '{"title":"Updated Test Course"}' http://localhost:4000/api/admin/courses/$COURSE_ID)
echo "Update course response: $update_resp"

# 5. Deactivate the course
deact_resp=$(auth_curl -X PATCH -H "Content-Type: application/json" -d '{"isActive":false}' http://localhost:4000/api/admin/courses/$COURSE_ID/activate)
echo "Deactivate course response: $deact_resp"

# 6. Create a batch for the course
batch_resp=$(auth_curl -X POST -H "Content-Type: application/json" -d '{"name":"Batch 1","startDate":"2024-01-01","endDate":"2024-06-01"}' http://localhost:4000/api/admin/courses/$COURSE_ID/batches)
echo "Create batch response: $batch_resp"
BATCH_ID=$(echo "$batch_resp" | grep -o "\"id\":\s*[0-9]*" | grep -o "[0-9]*" | head -n1)
if [ -z "$BATCH_ID" ]; then echo "Failed to create batch"; exit 1; fi

echo "Created batch ID: $BATCH_ID"

# 7. List batches for the course
list_batches_resp=$(auth_curl http://localhost:4000/api/admin/courses/$COURSE_ID/batches)
echo "List batches response: $list_batches_resp"

# 8. Update batch name
update_batch_resp=$(auth_curl -X PATCH -H "Content-Type: application/json" -d '{"name":"Updated Batch 1"}' http://localhost:4000/api/admin/batches/$BATCH_ID)
echo "Update batch response: $update_batch_resp"

# 9. Deactivate the batch
deact_batch_resp=$(auth_curl -X PATCH -H "Content-Type: application/json" -d '{"isActive":false}' http://localhost:4000/api/admin/batches/$BATCH_ID/activate)
echo "Deactivate batch response: $deact_batch_resp"

# 10. List enrollments for the batch (should be empty)
enroll_resp=$(auth_curl http://localhost:4000/api/admin/batches/$BATCH_ID/enrollments)
echo "Enrollments response: $enroll_resp"

echo "All admin endpoint tests completed."
