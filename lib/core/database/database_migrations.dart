import 'package:sqflite/sqflite.dart';

class DatabaseMigrations {
  static Future<void> createTables(Database db) async {
    // 1. UTILISATEURS
    await db.execute('''
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        uid_distant TEXT UNIQUE,
        nom TEXT NOT NULL,
        prenom TEXT NOT NULL,
        adresse TEXT,
        telephone TEXT,
        email TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK(role IN ('gestionnaire', 'conducteur')),
        actif INTEGER NOT NULL DEFAULT 1,
        statut_sync TEXT NOT NULL DEFAULT 'synchronise',
        created_at TEXT,
        updated_at TEXT
      )
    ''');

    // 2. CONDUCTEURS
    await db.execute('''
      CREATE TABLE conducteurs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        numero_permis TEXT NOT NULL,
        date_expiration_permis TEXT,
        statut_sync TEXT NOT NULL DEFAULT 'synchronise',
        updated_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
          ON DELETE RESTRICT
      )
    ''');

    // 3. STATIONS
    await db.execute('''
      CREATE TABLE stations (
        id TEXT PRIMARY KEY,
        id_distant TEXT UNIQUE,
        nom TEXT NOT NULL,
        ville TEXT,
        adresse TEXT,
        contact TEXT,
        carburants_json TEXT,
        actif INTEGER NOT NULL DEFAULT 1,
        statut_sync TEXT NOT NULL DEFAULT 'synchronise',
        updated_at TEXT
      )
    ''');

    // 4. VEHICULES
    await db.execute('''
      CREATE TABLE vehicules (
        id TEXT PRIMARY KEY,
        id_distant TEXT UNIQUE,
        immatriculation TEXT NOT NULL UNIQUE,
        marque TEXT NOT NULL,
        modele TEXT NOT NULL,
        type TEXT NOT NULL,
        carburant TEXT NOT NULL,
        capacite_reservoir REAL NOT NULL,
        kilometrage REAL NOT NULL DEFAULT 0,
        etat TEXT NOT NULL DEFAULT 'disponible',
        actif INTEGER NOT NULL DEFAULT 1,
        statut_sync TEXT NOT NULL DEFAULT 'synchronise',
        updated_at TEXT
      )
    ''');

    // 5. AFFECTATIONS
    await db.execute('''
      CREATE TABLE affectations (
        id TEXT PRIMARY KEY,
        id_distant TEXT UNIQUE,
        vehicule_id TEXT NOT NULL,
        conducteur_id TEXT NOT NULL,
        date_debut TEXT NOT NULL,
        date_fin TEXT,
        statut_sync TEXT NOT NULL DEFAULT 'synchronise',
        updated_at TEXT,
        FOREIGN KEY (vehicule_id) REFERENCES vehicules(id)
          ON DELETE RESTRICT,
        FOREIGN KEY (conducteur_id) REFERENCES conducteurs(id)
          ON DELETE RESTRICT
      )
    ''');

    // Un véhicule ne peut avoir qu'une seule affectation active.
    // Un conducteur peut avoir plusieurs véhicules.
    await db.execute('''
      CREATE UNIQUE INDEX idx_affectation_vehicule_active
      ON affectations(vehicule_id)
      WHERE date_fin IS NULL
    ''');

    // 6. BONS DE CARBURANT
    await db.execute('''
      CREATE TABLE bons_carburant (
        id TEXT PRIMARY KEY,
        id_distant TEXT UNIQUE,
        numero_bon TEXT,
        date_heure TEXT NOT NULL,

        vehicule_id TEXT NOT NULL,
        conducteur_id TEXT NOT NULL,
        affectation_id TEXT NOT NULL,
        station_id TEXT NOT NULL,

        type_carburant TEXT NOT NULL,
        litres REAL NOT NULL CHECK(litres > 0),
        prix_unitaire REAL NOT NULL CHECK(prix_unitaire >= 0),
        montant REAL NOT NULL CHECK(montant >= 0),
        kilometrage REAL NOT NULL CHECK(kilometrage >= 0),

        statut_validation TEXT NOT NULL DEFAULT 'brouillon'
          CHECK(statut_validation IN (
            'brouillon',
            'en_attente',
            'valide',
            'rejete'
          )),

        chemin_image TEXT,
        image_url TEXT,

        valide_par_uid TEXT,
        date_validation TEXT,
        motif_rejet TEXT,

        supprime INTEGER NOT NULL DEFAULT 0,

        statut_sync TEXT NOT NULL DEFAULT 'en_attente'
          CHECK(statut_sync IN (
            'en_attente',
            'synchronise',
            'erreur'
          )),

        erreur_sync TEXT,
        last_sync_at TEXT,
        created_at TEXT,
        updated_at TEXT,

        FOREIGN KEY (vehicule_id) REFERENCES vehicules(id)
          ON DELETE RESTRICT,
        FOREIGN KEY (conducteur_id) REFERENCES conducteurs(id)
          ON DELETE RESTRICT,
        FOREIGN KEY (affectation_id) REFERENCES affectations(id)
          ON DELETE RESTRICT,
        FOREIGN KEY (station_id) REFERENCES stations(id)
          ON DELETE RESTRICT
      )
    ''');

    // 7. FILE D'ATTENTE DES SYNCHRONISATIONS
    await db.execute('''
      CREATE TABLE synchronisations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entite TEXT NOT NULL,
        entite_id TEXT NOT NULL,
        operation TEXT NOT NULL
          CHECK(operation IN ('create', 'update', 'delete')),
        payload_json TEXT,
        statut TEXT NOT NULL DEFAULT 'en_attente'
          CHECK(statut IN ('en_attente', 'en_cours', 'erreur')),
        tentatives INTEGER NOT NULL DEFAULT 0,
        derniere_erreur TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT
      )
    ''');

    // INDEX POUR ACCELERER LES RECHERCHES

    await db.execute('''
      CREATE INDEX idx_bons_date
      ON bons_carburant(date_heure)
    ''');

    await db.execute('''
      CREATE INDEX idx_bons_vehicule
      ON bons_carburant(vehicule_id)
    ''');

    await db.execute('''
      CREATE INDEX idx_bons_conducteur
      ON bons_carburant(conducteur_id)
    ''');

    await db.execute('''
      CREATE INDEX idx_bons_station
      ON bons_carburant(station_id)
    ''');

    await db.execute('''
      CREATE INDEX idx_bons_statut
      ON bons_carburant(statut_validation)
    ''');

    await db.execute('''
      CREATE INDEX idx_bons_sync
      ON bons_carburant(statut_sync)
    ''');

    await db.execute('''
      CREATE INDEX idx_sync_statut
      ON synchronisations(statut)
    ''');

    await db.execute('''
      CREATE INDEX idx_sync_entite
      ON synchronisations(entite, entite_id)
    ''');
  }
}