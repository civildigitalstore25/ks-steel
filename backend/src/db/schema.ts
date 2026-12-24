// K.S. Steel Corporation schema (MySQL 8 / MariaDB 10.5+). Applied on startup; every statement is idempotent.
// `mongo_id` keeps the original MongoDB ObjectId of records copied from Atlas.
export const SCHEMA_SQL = String.raw`

CREATE TABLE IF NOT EXISTS users (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email                VARCHAR(190) NOT NULL,
  password_hash        VARCHAR(100) NOT NULL,
  role                 ENUM('superadmin','admin') NOT NULL DEFAULT 'admin',
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  mongo_id             CHAR(24) NULL,
  created_at           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_mongo (mongo_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  pk                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id                VARCHAR(190) NOT NULL,
  slug              VARCHAR(190) NOT NULL,
  name              VARCHAR(255) NOT NULL,
  brand             VARCHAR(255) NULL,
  brand_logo        VARCHAR(1000) NULL,
  category          VARCHAR(190) NOT NULL,
  category_id       VARCHAR(190) NOT NULL,
  short_description TEXT NOT NULL,
  description       MEDIUMTEXT NOT NULL,
  image             VARCHAR(1000) NOT NULL DEFAULT '',
  image_alt         VARCHAR(500) NULL,
  gallery           LONGTEXT NULL,          -- JSON array of URLs
  specifications    LONGTEXT NULL,          -- JSON object
  is_active         TINYINT(1) NOT NULL DEFAULT 1,
  is_popular        TINYINT(1) NOT NULL DEFAULT 0,
  is_placeholder    TINYINT(1) NOT NULL DEFAULT 0,
  verification_note TEXT NULL,
  mongo_id          CHAR(24) NULL,
  created_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_products_id (id),
  UNIQUE KEY uq_products_slug (slug),
  UNIQUE KEY uq_products_mongo (mongo_id),
  KEY ix_products_active_created (is_active, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blogs (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(255) NOT NULL,
  slug             VARCHAR(190) NOT NULL,
  excerpt          VARCHAR(500) NOT NULL,
  content          MEDIUMTEXT NOT NULL,
  cover_image      VARCHAR(1000) NULL,
  cover_image_alt  VARCHAR(255) NULL,
  meta_title       VARCHAR(255) NULL,
  meta_description VARCHAR(500) NULL,
  status           ENUM('draft','published') NOT NULL DEFAULT 'draft',
  author_name      VARCHAR(120) NOT NULL,
  published_at     DATETIME(3) NULL,
  mongo_id         CHAR(24) NULL,
  created_at       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_blogs_slug (slug),
  UNIQUE KEY uq_blogs_mongo (mongo_id),
  KEY ix_blogs_status_published (status, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;
