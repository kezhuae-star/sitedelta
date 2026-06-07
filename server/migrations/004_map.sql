-- Координаты объектов (для карты)
ALTER TABLE projects ADD COLUMN IF NOT EXISTS lat DECIMAL(10,7);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS lng DECIMAL(10,7);
