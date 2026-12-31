resource "aws_elasticache_subnet_group" "this" {
  name       = "${local.name}-redis"
  subnet_ids = aws_subnet.private_data[*].id

  tags = { Name = "${local.name}-redis" }
}

# Redis is cache/session infrastructure only; Postgres remains authoritative. The API's
# Redis-backed cart adapter is wired through Cart__Provider=Redis and the
# Cart__Redis__ConnectionString secret (injected from Secrets Manager in compute.tf).
# TLS in transit plus AUTH token are enabled; the token comes from the sensitive
# TF_VAR_redis_auth_token variable (state is in the encrypted, access-logged backend
# bucket) and the matching connection-string secret is populated out-of-band.
# If Redis is unreachable the runtime cart store degrades to its in-process fallback and
# /health/ready reports Degraded; multi-instance cart consistency is not guaranteed then.
resource "aws_elasticache_replication_group" "this" {
  replication_group_id = substr("${local.name}-redis", 0, 40)
  description          = "VELORA ${var.environment} Redis (cache/session only)"

  engine         = "redis"
  engine_version = "7.1"
  node_type      = var.redis_node_type
  port           = 6379

  num_cache_clusters         = var.redis_num_cache_clusters
  automatic_failover_enabled = var.redis_num_cache_clusters > 1
  multi_az_enabled           = var.redis_num_cache_clusters > 1

  subnet_group_name  = aws_elasticache_subnet_group.this.name
  security_group_ids = [aws_security_group.redis.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                 = var.redis_auth_token

  apply_immediately = var.environment != "prod"

  tags = { Name = "${local.name}-redis" }
}