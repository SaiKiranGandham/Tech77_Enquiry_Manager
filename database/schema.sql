-- Atelier Kāya Interior Design Studio
-- Enquiry Manager Database Schema & Sample Data (MySQL 8.0+ / MariaDB 10.4+)

CREATE DATABASE IF NOT EXISTS atelier_kaya
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE atelier_kaya;

DROP TABLE IF EXISTS enquiries;

CREATE TABLE enquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(150) NOT NULL,
  service VARCHAR(80) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('New', 'Contacted', 'Closed') NOT NULL DEFAULT 'New',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_status (status),
  INDEX idx_created_at (created_at),
  INDEX idx_name (name),
  INDEX idx_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sample enquiries (10 realistic records spanning New, Contacted, and Closed)
INSERT INTO enquiries (name, phone, email, service, message, status, created_at) VALUES
('Ananya Reddy', '+91 98480 23145', 'ananya.reddy@example.com', 'Full Home Interiors',
 'We just received keys to our 3BHK apartment in Jubilee Hills (1,850 sq ft). Looking for a warm minimalist aesthetic with natural oak, linen textures, and soft cove lighting.',
 'New', '2026-12-30 17:45:00'),

('Vikram Malhotra', '+91 98111 45092', 'vikram.m@example.com', 'Office & Studio Design',
 'Expanding our boutique architecture consultancy to a 1,200 sq ft loft in Indiranagar. Need acoustic meeting pods, collaborative desks, and a welcoming client lounge.',
 'New', '2026-12-30 11:20:00'),

('Meera Nair', '+91 94471 88210', 'meera.nair@example.com', 'Kitchen & Wardrobes',
 'Renovating our L-shaped modular kitchen and two floor-to-ceiling wardrobes. Interested in matte fluted shutters, quartz countertops, and hidden pantry storage.',
 'Contacted', '2026-12-29 15:10:00'),

('Rohan Kulkarni', '+91 97654 32109', 'rohan.k@example.com', 'Living & Dining Design',
 'Our living-dining area feels cramped and dark. Hoping to redesign the TV console, add a 6-seater walnut dining table, and improve daylight flow.',
 'Contacted', '2026-12-28 09:35:00'),

('Priya Sharma', '+91 98201 77431', 'priya.sharma@example.com', 'Space Consultation',
 'Before committing to a full renovation, we would love a 2-hour walkthrough to get layout suggestions, paint palettes, and lighting advice for our villa.',
 'New', '2026-12-27 18:05:00'),

('Karthik Iyer', '+91 90045 61290', 'karthik.iyer@example.com', 'Full Home Interiors',
 'Complete turnkey interior design for a 2BHK rental-turned-family home. Timeline is flexible, starting early February 2027. Budget around 14-16 lakhs.',
 'Closed', '2026-12-24 14:40:00'),

('Divya Menon', '+91 98860 55412', 'divya.menon@example.com', 'Living & Dining Design',
 'Seeking custom drapery, statement pendant lighting, and a serene reading corner in our double-height living room.',
 'Contacted', '2026-12-22 12:15:00'),

('Siddharth Verma', '+91 99100 34821', 'siddharth.v@example.com', 'Kitchen & Wardrobes',
 'Need a sleek handle-less kitchen with integrated appliances and a walk-in wardrobe tailored for our master suite.',
 'Closed', '2026-12-19 16:50:00'),

('Neha Gupta', '+91 98300 91827', 'neha.gupta@example.com', 'Office & Studio Design',
 'Opening a serene wellness and pilates studio (950 sq ft). Would love earthy plaster walls, arched mirrors, and a calm reception desk.',
 'New', '2026-12-18 10:05:00'),

('Arjun Deshmukh', '+91 98220 64510', 'arjun.d@example.com', 'Space Consultation',
 'Looking for a quick consultation on rearranging our home office and selecting ergonomic yet refined furniture pieces.',
 'Closed', '2026-12-15 13:25:00');
