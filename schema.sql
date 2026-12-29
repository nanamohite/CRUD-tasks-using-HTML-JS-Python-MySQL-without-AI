CREATE DATABASE IF NOT EXISTS `crud-python`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `crud-python`;

CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    emailid VARCHAR(254) NOT NULL,
    password VARCHAR(255) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_emailid (emailid)
);
