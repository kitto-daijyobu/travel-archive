// ===== 인터넷 저장소 (Firebase) =====
// 투두 앱과 같은 저장소(todomate-project)를 써요. 여행 데이터는 users/(내 계정)/trips 아래에만 저장해요.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  writeBatch,
  onSnapshot,
} from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// 인터넷이 잠깐 끊겨도 쓸 수 있게, 이 기기에도 사본을 저장해 둬요
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

let uid = null;
const tripsCol = () => collection(db, 'users', uid, 'trips');
const plansCol = (tripId) => collection(db, 'users', uid, 'trips', tripId, 'plans');

export const watchAuth = (callback) => onAuthStateChanged(auth, callback);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);
export function useAccount(userId) {
  uid = userId;
}

export const watchTrips = (callback, onError) =>
  onSnapshot(tripsCol(), (snap) => callback(snap.docs.map((d) => d.data())), onError);

export const watchPlans = (tripId, callback, onError) =>
  onSnapshot(plansCol(tripId), (snap) => callback(snap.docs.map((d) => d.data())), onError);

export const remote = {
  saveTrip: (trip) => setDoc(doc(tripsCol(), trip.id), trip),
  // 여행을 지우면 그 안의 일정도 함께 지워요
  async deleteTrip(tripId) {
    const plans = await getDocs(plansCol(tripId));
    const batch = writeBatch(db);
    plans.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(tripsCol(), tripId));
    await batch.commit();
  },
  savePlan: (tripId, plan) => setDoc(doc(plansCol(tripId), plan.id), plan),
  updatePlan: (tripId, id, fields) => updateDoc(doc(plansCol(tripId), id), fields),
  deletePlan: (tripId, id) => deleteDoc(doc(plansCol(tripId), id)),
};
