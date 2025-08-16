# Redis Cache Utils

A reusable utility for caching data in Redis with support for both:

- **TCP-based Redis** (using [ioredis](https://github.com/redis/ioredis)) – ideal for self-hosted Redis or Redis Enterprise.
- **HTTP/REST-based Redis** (using [Upstash Redis](https://upstash.com/)) – serverless and easy to use in serverless environments.

This utility includes **grouped cache invalidation** (cache keys can be grouped under a logical key and cleared together) and **deterministic cache key generation** for APIs.

---

## Features

- Supports both **Redis TCP (ioredis)** and **Redis HTTP (Upstash)**.
- **Cache grouping**: easily invalidate related cache keys at once.
- **Automatic TTL handling** to prevent memory leaks.
- **Deterministic cache keys** with SHA-256 hashing.
- Simple API for `set`, `get`, `del`, and group management.

---

## Env Variables

```bash
# Choose Redis connection type
USE_REDIS_TCP=true   # set to "false" if using Upstash (HTTP mode)

# TCP connection (for ioredis)
REDIS_TCP_URI=redis://default:password@localhost:6379

# Upstash REST connection
REDIS_HTTPS_URL=https://your-upstash-url
REDIS_HTTPS_TOKEN=your-upstash-token
```

Happy Hacking!
