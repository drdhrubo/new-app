import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { COMMUNITY_STARTER_PEERS } from '../lib/constants';
import type { UserProfile } from '../types';

const LOCAL_PROFILE_KEY = 'gademeet_preview_profile_v1';
const LOCAL_BLOCKS_KEY = 'gademeet_preview_blocks_v1';

function getSessionProfileKey(): string {
  if (typeof window === 'undefined') return LOCAL_PROFILE_KEY;
  const params = new URLSearchParams(window.location.search);
  const slot = params.get('session');
  return slot ? `${LOCAL_PROFILE_KEY}_${slot}` : LOCAL_PROFILE_KEY;
}

function getSessionBlocksKey(): string {
  if (typeof window === 'undefined') return LOCAL_BLOCKS_KEY;
  const params = new URLSearchParams(window.location.search);
  const slot = params.get('session');
  return slot ? `${LOCAL_BLOCKS_KEY}_${slot}` : LOCAL_BLOCKS_KEY;
}

function getInitialPreviewProfile(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(getSessionProfileKey());
    if (stored) {
      return JSON.parse(stored) as UserProfile;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const slot = params.get('session') || 'demo';
      const autoProfile: UserProfile = {
        uid: `preview_${slot}_${Math.random().toString(36).slice(2, 6)}`,
        displayName: slot === 'bob' ? 'Mateo S.' : 'Nadia R.',
        avatarUrl:
          slot === 'bob'
            ? COMMUNITY_STARTER_PEERS[1].avatarUrl
            : COMMUNITY_STARTER_PEERS[2].avatarUrl,
        language: 'English',
        interests: ['Language Practice', 'Software & Design'],
        ageVerified: true,
        acceptedRules: true,
        dailyMinutesUsed: 4,
        dailyMinutesLimit: 30,
        coins: 25,
        status: 'active',
        birthYear: 1998,
        authMode: 'preview',
      };
      localStorage.setItem(getSessionProfileKey(), JSON.stringify(autoProfile));
      return autoProfile;
    }
  } catch {
    return null;
  }
  return null;
}

export function useGademeetSession() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(() => getInitialPreviewProfile());
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(() => getInitialPreviewProfile() === null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Load preview session or autostart if requested
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        setLoadingProfile(true);
        try {
          const userRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            const banSnap = await getDoc(doc(db, 'bans', user.uid)).catch(() => null);
            const isBanned = Boolean(banSnap && banSnap.exists()) || data.status === 'banned';
            setProfile({
              uid: user.uid,
              displayName: String(data.displayName || user.displayName || 'Member'),
              avatarUrl: String(data.avatarUrl || COMMUNITY_STARTER_PEERS[0].avatarUrl),
              language: String(data.language || 'English'),
              interests: Array.isArray(data.interests) ? data.interests.map(String) : ['Language Practice'],
              ageVerified: Boolean(data.ageVerified),
              acceptedRules: Boolean(data.acceptedRules),
              dailyMinutesUsed: Number(data.dailyMinutesUsed || 0),
              dailyMinutesLimit: Number(data.dailyMinutesLimit || 30),
              coins: Number(data.coins || 20),
              status: isBanned ? 'banned' : 'active',
              email: user.email || undefined,
              authMode: 'firebase',
            });

            const blocksSnap = await getDocs(
              collection(db, 'users', user.uid, 'blocks'),
            ).catch(() => null);
            if (blocksSnap) {
              setBlockedIds(blocksSnap.docs.map((d) => d.id));
            }
          } else {
            setProfile(null);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        } finally {
          setLoadingProfile(false);
        }
        return;
      }

      // Check local preview profile or ?autostart=1
      try {
        const stored = localStorage.getItem(getSessionProfileKey());
        const storedBlocks = localStorage.getItem(getSessionBlocksKey());
        if (storedBlocks) {
          setBlockedIds(JSON.parse(storedBlocks));
        }

        if (stored) {
          const parsed = JSON.parse(stored) as UserProfile;
          // Check live ban status on backend
          const banRes = await fetch(`/api/moderation/ban-status/${encodeURIComponent(parsed.uid)}`)
            .then((r) => r.json())
            .catch(() => ({ banned: false }));
          setProfile({
            ...parsed,
            status: banRes.banned ? 'banned' : parsed.status,
          });
        } else if (
          typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('autostart') === '1'
        ) {
          const slot = new URLSearchParams(window.location.search).get('session') || 'demo';
          const autoProfile: UserProfile = {
            uid: `preview_${slot}_${Math.random().toString(36).slice(2, 6)}`,
            displayName: slot === 'bob' ? 'Mateo S.' : 'Nadia R.',
            avatarUrl:
              slot === 'bob'
                ? COMMUNITY_STARTER_PEERS[1].avatarUrl
                : COMMUNITY_STARTER_PEERS[2].avatarUrl,
            language: 'English',
            interests: ['Language Practice', 'Software & Design'],
            ageVerified: true,
            acceptedRules: true,
            dailyMinutesUsed: 4,
            dailyMinutesLimit: 30,
            coins: 25,
            status: 'active',
            birthYear: 1998,
            authMode: 'preview',
          };
          localStorage.setItem(getSessionProfileKey(), JSON.stringify(autoProfile));
          setProfile(autoProfile);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      } finally {
        setLoadingProfile(false);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const completeOnboarding = useCallback(
    async (input: {
      displayName: string;
      birthYear: number;
      language: string;
      interests: string[];
      avatarUrl: string;
      mode: 'firebase' | 'preview';
    }) => {
      setAuthError(null);
      if (input.mode === 'firebase') {
        const user = auth.currentUser || (await signInWithGoogle());
        const userPath = `users/${user.uid}`;
        const privatePath = `users/${user.uid}/private/info`;

        try {
          const existingSnap = await getDoc(doc(db, 'users', user.uid));
          if (!existingSnap.exists()) {
            await setDoc(doc(db, 'users', user.uid), {
              uid: user.uid,
              displayName: input.displayName.trim(),
              avatarUrl: input.avatarUrl,
              language: input.language,
              interests: input.interests.slice(0, 3),
              ageVerified: true,
              acceptedRules: true,
              dailyMinutesUsed: 0,
              dailyMinutesLimit: 30,
              coins: 25,
              status: 'active',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
              uid: user.uid,
              email: user.email || 'member@gademeet.com',
              birthYear: input.birthYear,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(doc(db, 'users', user.uid), {
              displayName: input.displayName.trim(),
              avatarUrl: input.avatarUrl,
              language: input.language,
              interests: input.interests.slice(0, 3),
              updatedAt: serverTimestamp(),
            });
          }

          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: input.displayName.trim(),
            avatarUrl: input.avatarUrl,
            language: input.language,
            interests: input.interests.slice(0, 3),
            ageVerified: true,
            acceptedRules: true,
            dailyMinutesUsed: existingSnap.exists() ? Number(existingSnap.data().dailyMinutesUsed || 0) : 0,
            dailyMinutesLimit: existingSnap.exists()
              ? Number(existingSnap.data().dailyMinutesLimit || 30)
              : 30,
            coins: existingSnap.exists() ? Number(existingSnap.data().coins || 25) : 25,
            status: 'active',
            birthYear: input.birthYear,
            email: user.email || undefined,
            authMode: 'firebase',
          };
          setProfile(newProfile);
          return newProfile;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${userPath} / ${privatePath}`);
        }
      }

      const slot =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('session') || 'local'
          : 'local';
      const previewProfile: UserProfile = {
        uid: `usr_${slot}_${Date.now().toString(36)}`,
        displayName: input.displayName.trim(),
        avatarUrl: input.avatarUrl,
        language: input.language,
        interests: input.interests.slice(0, 3),
        ageVerified: true,
        acceptedRules: true,
        dailyMinutesUsed: 0,
        dailyMinutesLimit: 30,
        coins: 25,
        status: 'active',
        birthYear: input.birthYear,
        authMode: 'preview',
      };
      localStorage.setItem(getSessionProfileKey(), JSON.stringify(previewProfile));
      setProfile(previewProfile);
      return previewProfile;
    },
    [signInWithGoogle],
  );

  const updatePreferences = useCallback(
    async (updates: Partial<Pick<UserProfile, 'displayName' | 'language' | 'interests' | 'dailyMinutesUsed' | 'coins'>>) => {
      if (!profile) return;
      const next: UserProfile = { ...profile, ...updates };
      setProfile(next);

      if (profile.authMode === 'firebase' && auth.currentUser) {
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
      } else {
        localStorage.setItem(getSessionProfileKey(), JSON.stringify(next));
      }
    },
    [profile],
  );

  const blockPeer = useCallback(
    async (blockedUid: string, reason: string) => {
      if (!profile || !blockedUid) return;
      const updated = Array.from(new Set([...blockedIds, blockedUid]));
      setBlockedIds(updated);

      if (profile.authMode === 'firebase' && auth.currentUser) {
        try {
          await setDoc(doc(db, 'users', auth.currentUser.uid, 'blocks', blockedUid), {
            blockedUid,
            reason: reason.slice(0, 200),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${auth.currentUser.uid}/blocks/${blockedUid}`,
          );
        }
      } else {
        localStorage.setItem(getSessionBlocksKey(), JSON.stringify(updated));
      }
    },
    [blockedIds, profile],
  );

  const unblockPeer = useCallback(
    async (blockedUid: string) => {
      if (!profile) return;
      const updated = blockedIds.filter((id) => id !== blockedUid);
      setBlockedIds(updated);

      if (profile.authMode === 'firebase' && auth.currentUser) {
        try {
          await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'blocks', blockedUid));
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.DELETE,
            `users/${auth.currentUser.uid}/blocks/${blockedUid}`,
          );
        }
      } else {
        localStorage.setItem(getSessionBlocksKey(), JSON.stringify(updated));
      }
    },
    [blockedIds, profile],
  );

  const markBanned = useCallback(() => {
    setProfile((prev) => {
      if (!prev) return prev;
      const updated: UserProfile = { ...prev, status: 'banned' };
      if (prev.authMode === 'preview') {
        localStorage.setItem(getSessionProfileKey(), JSON.stringify(updated));
      }
      return updated;
    });
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!profile) return;
    if (profile.authMode === 'firebase' && auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        const blocksSnap = await getDocs(
          collection(db, 'users', uid, 'blocks'),
        ).catch(() => null);
        if (blocksSnap) {
          await Promise.all(
            blocksSnap.docs.map((b) => deleteDoc(doc(db, 'users', uid, 'blocks', b.id))),
          );
        }
        await deleteDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => undefined);
        await deleteDoc(doc(db, 'users', uid));
        await signOut(auth);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }
    localStorage.removeItem(getSessionProfileKey());
    localStorage.removeItem(getSessionBlocksKey());
    setProfile(null);
    setBlockedIds([]);
  }, [profile]);

  const logout = useCallback(async () => {
    if (profile?.authMode === 'firebase') {
      await signOut(auth);
    }
    localStorage.removeItem(getSessionProfileKey());
    localStorage.removeItem(getSessionBlocksKey());
    setProfile(null);
    setBlockedIds([]);
  }, [profile]);

  return {
    firebaseUser,
    authReady,
    profile,
    blockedIds,
    loadingProfile,
    authError,
    signInWithGoogle,
    completeOnboarding,
    updatePreferences,
    blockPeer,
    unblockPeer,
    markBanned,
    deleteAccount,
    logout,
  };
}
