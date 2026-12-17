
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  addDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyCO9V9W7D1gR4IOf8wxSL0QxGQx5arAogM",
  authDomain: "savastalk.firebaseapp.com",
  projectId: "savastalk",
  storageBucket: "savastalk.firebasestorage.app",
  messagingSenderId: "300815893563",
  appId: "1:300815893563:web:2907201098e998a603081e"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const dateOf = value =>
  value?.toDate
    ? value.toDate().toISOString()
    : (value || new Date().toISOString());

const normalizeAspirasi = d => ({
  id: d.id || d.code,
  code: d.code || d.id,
  category: d.category || d.jenis || d.topik || "Lainnya",
  name: d.name || d.nama || "Anonim",
  title: d.title || d.judul || "",
  message: d.message || d.pesan || "",
  status: d.status || "Baru",
  response: d.response || d.tanggapan || "",
  date: dateOf(d.createdAt || d.date)
});

const normalizeMenfess = d => ({
  id: d.id || "",
  name: d.name || d.from || "Anonim",
  message: d.message || d.msg || "",
  spotifyUrl: d.spotifyUrl || "",
  date: dateOf(d.createdAt || d.date)
});

// AKSES FIREBASE UNTUK APP.JS DAN WORKER
window.savaAuth = {
  getCurrentUser() {
    return auth.currentUser;
  },

  async getIdToken() {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Silakan login sebagai OSIS terlebih dahulu.");
    }

    if ((user.email || "").toLowerCase() !== "osismpk141@sch.id") {
      throw new Error("Akun ini tidak memiliki akses OSIS.");
    }

    return await user.getIdToken(true);
  }
};

// DATABASE
window.savaDB = {

  // ASPIRASI
  async addAspirasi(item) {
    await setDoc(doc(db, "aspirasi", item.code), {
      code: item.code,
      jenis: item.category,
      topik: item.category,
      judul: item.title,
      pesan: item.message,
      status: "Baru",
      createdAt: serverTimestamp(),
      nama: item.name,
      anonim: item.anonymous
    });
  },

  async getAspirasiByCode(code) {
    const snap = await getDoc(doc(db, "aspirasi", code));

    return snap.exists()
      ? normalizeAspirasi({ ...snap.data(), id: snap.id })
      : null;
  },

  async loadAspirasi() {
    const snap = await getDocs(
      query(collection(db, "aspirasi"), orderBy("createdAt", "desc"))
    );

    return snap.docs.map(x =>
      normalizeAspirasi({ ...x.data(), id: x.id })
    );
  },

  async updateAspirasi(id, status, response) {
    await updateDoc(doc(db, "aspirasi", id), {
      status,
      response: response.trim(),
      updatedAt: serverTimestamp()
    });
  },

  async deleteAspirasi(id) {
    await deleteDoc(doc(db, "aspirasi", id));
  },

  // MENFESS
  async addMenfess(item) {
    await addDoc(collection(db, "menfess"), {
      from: item.name,
      to: "Umum",
      msg: item.message,
      spotifyUrl: item.spotifyUrl || "",
      createdAt: serverTimestamp()
    });
  },

  async loadMenfess() {
    const snap = await getDocs(
      query(collection(db, "menfess"), orderBy("createdAt", "desc"))
    );

    window.cloudMenfessCache = snap.docs.map(x =>
      normalizeMenfess({ ...x.data(), id: x.id })
    );

    return window.cloudMenfessCache;
  },

  // HAPUS MENFESS KHUSUS OSIS
  async deleteMenfess(id) {
    const user = auth.currentUser;

    if (
      !user ||
      (user.email || "").toLowerCase() !== "osismpk141@sch.id"
    ) {
      throw new Error("Hanya akun OSIS yang boleh menghapus Menfess.");
    }

    await deleteDoc(doc(db, "menfess", id));
  }
};

// LOAD MENFESS
try {
  const posts = await window.savaDB.loadMenfess();

  window.dispatchEvent(
    new CustomEvent("sava-menfess-loaded", { detail: posts })
  );
} catch (err) {
  console.warn("Menfess Firestore belum dapat dibaca:", err);
}

window.addEventListener("sava-menfess-loaded", e => {
  window.cloudMenfessCache = e.detail;
  document.dispatchEvent(new Event("sava-refresh-cloud"));
});

// LOGIN OSIS
const loginPanel = document.getElementById("osisLoginPanel");
const dashboard = document.getElementById("osisDashboard");
const loginForm = document.getElementById("osisLoginForm");
const loginMessage = document.getElementById("osisLoginMessage");
const loginButton = document.getElementById("osisLoginButton");

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  loginButton.disabled = true;
  loginMessage.textContent = "Sedang memverifikasi akun...";

  try {
    const email = document.getElementById("osisEmail").value.trim();
    const password = document.getElementById("osisPassword").value;

    await signInWithEmailAndPassword(auth, email, password);

    loginMessage.textContent = "Login berhasil.";
    loginForm.reset();

  } catch (error) {
    loginMessage.textContent =
      "Login gagal. Periksa email dan password, lalu coba lagi.";
  } finally {
    loginButton.disabled = false;
  }
});

// LOGOUT
document.getElementById("osisLogoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch {
    loginMessage.textContent =
      "Gagal keluar. Periksa koneksi internet lalu coba lagi.";
  }
});

// STATUS LOGIN
onAuthStateChanged(auth, async user => {
  const allowedEmail = "osismpk141@sch.id";

  const isAuthorized =
    !!user &&
    (user.email || "").toLowerCase() === allowedEmail;

  window.dispatchEvent(
    new CustomEvent("sava-osis-auth-changed", {
      detail: { isAuthorized }
    })
  );

  loginPanel.hidden = isAuthorized;
  dashboard.hidden = !isAuthorized;

  if (isAuthorized) {
    document.getElementById("osisSignedInAs").textContent =
      "Login sebagai " + user.email;

    try {
      const rows = await window.savaDB.loadAspirasi();

      window.dispatchEvent(
        new CustomEvent("sava-aspirasi-loaded", { detail: rows })
      );

    } catch (err) {
      loginMessage.textContent =
        "Login berhasil, tetapi data Firestore tidak dapat dibaca. Periksa Rules.";
    }

  } else if (user) {
    await signOut(auth);
    loginMessage.textContent =
      "Akun ini tidak termasuk akun pengurus OSIS yang diizinkan.";
  }
});
