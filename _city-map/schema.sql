CREATE TABLE IF NOT EXISTS city_days (
    day TEXT NOT NULL,
    country TEXT NOT NULL,
    region TEXT NOT NULL,
    city TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    views INTEGER NOT NULL,
    PRIMARY KEY (day, country, region, city)
) WITHOUT ROWID;
