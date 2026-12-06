import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../Firebase/Firebase.js';
import { useAuth } from '../contexts/authContext';

// Artist subscriptions ("follow"). What a follow means for delivery:
//  - signed in:  users/{uid}.followedArtists (array of artist names) + users/{uid}.email
//  - guest:      artistFollows/{email}__{artist} documents, one per email and artist
// A mailer (Cloud Function / email service) reads these to send recommendations, merch sales and news.
// Follows are also mirrored in localStorage so the button state survives a reload.

const FollowsContext = createContext();

export const useFollows = () => {
  const context = useContext(FollowsContext);
  if (!context) throw new Error('useFollows must be used within FollowsProvider');
  return context;
};

const readLocal = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the follow still goes to the server */
  }
};

const guestDocId = (email, artist) => `${email.toLowerCase()}__${artist.toLowerCase()}`.replace(/\//g, '_');

export const FollowsProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const [followed, setFollowed] = useState(() => readLocal('followedArtists', []));
  const [guestEmail, setGuestEmail] = useState(() => readLocal('followEmail', ''));

  // on login, merge the account's follows with the ones picked before logging in
  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    (async () => {
      try {
        const ref = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(ref);
        const remote = snap.exists() ? snap.data().followedArtists || [] : [];
        const merged = [...new Set([...remote, ...readLocal('followedArtists', [])])];
        if (cancelled) return;
        setFollowed(merged);
        writeLocal('followedArtists', merged);
        if (merged.length !== remote.length || !snap.data()?.email) {
          await setDoc(ref, { followedArtists: merged, email: currentUser.email || null }, { merge: true });
        }
      } catch (error) {
        console.error('Follows sync failed, using local copy:', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const isFollowing = useCallback((artist) => followed.includes(artist), [followed]);

  // Follows an artist. Guests must give an email (that is where the newsletter goes).
  const follow = async (artist, email) => {
    const next = [...new Set([...followed, artist])];
    setFollowed(next);
    writeLocal('followedArtists', next);
    try {
      if (currentUser) {
        await setDoc(
          doc(db, 'users', currentUser.uid),
          { followedArtists: next, email: currentUser.email || null },
          { merge: true }
        );
      } else if (email) {
        setGuestEmail(email);
        writeLocal('followEmail', email);
        await setDoc(doc(db, 'artistFollows', guestDocId(email, artist)), {
          email,
          artist,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      console.error('Follow sync failed:', error); // the local follow stays
    }
  };

  const unfollow = async (artist) => {
    const next = followed.filter((a) => a !== artist);
    setFollowed(next);
    writeLocal('followedArtists', next);
    try {
      if (currentUser) {
        await setDoc(doc(db, 'users', currentUser.uid), { followedArtists: next }, { merge: true });
      } else if (guestEmail) {
        await deleteDoc(doc(db, 'artistFollows', guestDocId(guestEmail, artist)));
      }
    } catch (error) {
      console.error('Unfollow sync failed:', error);
    }
  };

  const value = { followed, isFollowing, follow, unfollow, guestEmail, isSignedIn: Boolean(currentUser) };
  return <FollowsContext.Provider value={value}>{children}</FollowsContext.Provider>;
};

export default FollowsProvider;
