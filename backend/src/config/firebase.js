const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth: firebaseGetAuth } = require('firebase-admin/auth');
require('dotenv').config();

let _db;
let _auth;

function initializeFirebase() {
  if (getApps().length === 0) {
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
        ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        : undefined,
    };

    initializeApp({
      credential: cert(serviceAccount),
    });
  }

  _db = getFirestore();
  _auth = firebaseGetAuth();

  return { db: _db, auth: _auth };
}

function getDb() {
  if (!_db) initializeFirebase();
  return _db;
}

function getAuth() {
  if (!_auth) initializeFirebase();
  return _auth;
}

module.exports = { initializeFirebase, getDb, getAuth };
