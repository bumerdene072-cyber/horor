CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
    publication_date TEXT, institution TEXT NOT NULL, url TEXT NOT NULL,
    source_type TEXT NOT NULL, locator TEXT NOT NULL, status TEXT NOT NULL,
    access_date TEXT NOT NULL, rights_status TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tarot_decks (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, artwork_creator TEXT, publisher TEXT,
    source_id TEXT NOT NULL REFERENCES sources(id), status TEXT NOT NULL, expected_cards INTEGER
);
CREATE TABLE IF NOT EXISTS tarot_cards (
    id TEXT PRIMARY KEY, deck_id TEXT NOT NULL REFERENCES tarot_decks(id),
    card_number INTEGER, name TEXT NOT NULL, arcana TEXT NOT NULL CHECK(arcana IN ('major','minor')),
    suit TEXT, rank INTEGER, source_id TEXT NOT NULL REFERENCES sources(id),
    status TEXT NOT NULL, image_url TEXT, image_source TEXT REFERENCES sources(id),
    rights_status TEXT NOT NULL,
    CHECK(image_url IS NULL OR (image_source IS NOT NULL AND rights_status = 'approved')),
    CHECK(
      (arcana = 'major' AND card_number IS NOT NULL AND card_number BETWEEN 0 AND 21 AND suit IS NULL AND rank IS NULL)
      OR
      (arcana = 'minor' AND card_number IS NULL AND suit IS NOT NULL AND suit IN ('Wands','Cups','Swords','Pentacles') AND rank IS NOT NULL AND rank BETWEEN 1 AND 14)
    ),
    UNIQUE(deck_id, card_number), UNIQUE(deck_id, suit, rank),
    UNIQUE(deck_id, id)
);
CREATE TABLE IF NOT EXISTS tarot_interpretations (
    id TEXT PRIMARY KEY, card_id TEXT NOT NULL REFERENCES tarot_cards(id),
    orientation TEXT NOT NULL CHECK(orientation IN ('upright','reversed')),
    locale TEXT NOT NULL CHECK(locale IN ('en','mn')),
    kind TEXT NOT NULL CHECK(kind IN ('historical','traditional','modern','editorial')),
    topic TEXT NOT NULL, meaning TEXT NOT NULL, source_id TEXT REFERENCES sources(id),
    status TEXT NOT NULL CHECK(status IN ('draft','approved')), version TEXT NOT NULL,
    CHECK(kind = 'editorial' OR source_id IS NOT NULL),
    UNIQUE(card_id, orientation, locale, kind, topic, version)
);
CREATE TABLE IF NOT EXISTS readings (
    id TEXT PRIMARY KEY, deck_id TEXT NOT NULL REFERENCES tarot_decks(id),
    spread_id TEXT NOT NULL, question TEXT NOT NULL, drawn_at TEXT NOT NULL,
    dataset_version TEXT NOT NULL, interpretation_version TEXT,
    UNIQUE(id, deck_id)
);
CREATE TABLE IF NOT EXISTS reading_cards (
    reading_id TEXT NOT NULL, deck_id TEXT NOT NULL, card_id TEXT NOT NULL,
    position INTEGER NOT NULL CHECK(position > 0),
    orientation TEXT NOT NULL CHECK(orientation IN ('upright','reversed')),
    PRIMARY KEY(reading_id, position), UNIQUE(reading_id, card_id),
    FOREIGN KEY(reading_id, deck_id) REFERENCES readings(id, deck_id),
    FOREIGN KEY(deck_id, card_id) REFERENCES tarot_cards(deck_id, id)
);

CREATE TABLE IF NOT EXISTS report_orders (
    id TEXT PRIMARY KEY,
    access_hash TEXT NOT NULL,
    tier TEXT NOT NULL CHECK(tier IN ('standard','detailed')),
    amount INTEGER NOT NULL CHECK(amount > 0),
    created_at TEXT NOT NULL,
    report_json TEXT NOT NULL,
    wire_intent TEXT UNIQUE,
    paid_at TEXT
);
