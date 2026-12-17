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

// 준비 탭 항목 (사전 체크·짐 싸기·쇼핑 목록·위시): trips/(여행)/items
const itemsCol = (tripId) => collection(db, 'users', uid, 'trips', tripId, 'items');
export const watchItems = (tripId, callback, onError) =>
  onSnapshot(itemsCol(tripId), (snap) => callback(snap.docs.map((d) => d.data())), onError);

export const remote = {
  saveTrip: (trip) => setDoc(doc(tripsCol(), trip.id), trip),
  updateTrip: (tripId, fields) => updateDoc(doc(tripsCol(), tripId), fields),
  // 여행을 지우면 그 안의 일정·준비 항목도 함께 지워요
  async deleteTrip(tripId) {
    const [plans, items] = await Promise.all([getDocs(plansCol(tripId)), getDocs(itemsCol(tripId))]);
    const refs = [...plans.docs, ...items.docs].map((d) => d.ref);
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    await deleteDoc(doc(tripsCol(), tripId));
  },
  // 기본 목록을 한 번에 넣어요 (묶음 순서는 여행 문서의 groups에)
  async seedPrep(tripId, groups, items) {
    const batch = writeBatch(db);
    items.forEach((it) => batch.set(doc(itemsCol(tripId), it.id), it));
    batch.update(doc(tripsCol(), tripId), { groups });
    await batch.commit();
  },
  saveItem: (tripId, item) => setDoc(doc(itemsCol(tripId), item.id), item),
  updateItem: (tripId, id, fields) => updateDoc(doc(itemsCol(tripId), id), fields),
  deleteItem: (tripId, id) => deleteDoc(doc(itemsCol(tripId), id)),
  async deleteItems(tripId, ids) {
    const batch = writeBatch(db);
    ids.forEach((id) => batch.delete(doc(itemsCol(tripId), id)));
    await batch.commit();
  },
  savePlan: (tripId, plan) => setDoc(doc(plansCol(tripId), plan.id), plan),
  updatePlan: (tripId, id, fields) => updateDoc(doc(plansCol(tripId), id), fields),
  deletePlan: (tripId, id) => deleteDoc(doc(plansCol(tripId), id)),
};
