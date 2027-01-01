import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';

import 'database_migrations.dart';
import 'database_tables.dart';

class DatabaseHelper {
  // Instance unique de la base de données.
  static final DatabaseHelper instance = DatabaseHelper._init();

  static Database? _database;

  DatabaseHelper._init();

  // Accès à la base de données.
  Future<Database> get database async {
    if (_database != null) {
      return _database!;
    }

    _database = await _initDatabase();
    return _database!;
  }

  // Initialisation de la base de données.
  Future<Database> _initDatabase() async {
    final databasePath = await getDatabasesPath();

    final path = join(
      databasePath,
      DatabaseConstants.databaseName,
    );

    return await openDatabase(
      path,
      version: DatabaseConstants.databaseVersion,

      // Configuration avant la création de la base.
      onConfigure: (db) async {
        await db.execute('PRAGMA foreign_keys = ON');
      },

      // Création des tables.
      onCreate: (db, version) async {
        await DatabaseMigrations.createTables(db);
      },

      // Gestion des futures mises à jour du schéma.
      onUpgrade: (db, oldVersion, newVersion) async {
        // Les migrations seront ajoutées ici
        // lorsque nous ferons évoluer la structure.
      },
    );
  }

  // Fermeture de la connexion.
  Future<void> close() async {
    final db = _database;

    if (db != null) {
      await db.close();
      _database = null;
    }
  }
}