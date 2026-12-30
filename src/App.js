import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import io from 'socket.io-client';
import axios from 'axios';
import JoinScreen from './components/JoinScreen';
import ChatScreen from './components/ChatScreen';
import './App.css';

const SOCKET_URL = 'https://chat-app-backend-2-hftu.onrender.com';
const API_URL = 'https://chat7-l7uc.onrender.com';
const TIMEOUT = 90000; // a sleeping Render server needs up to a minute

const socket = io(SOCKET_URL);

// Lets the key tag glide between the two screens in browsers that support it.
function changeScreen(update) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
  } else {
    document.startViewTransition(() => flushSync(update));
  }
}

// Turns a failed request or socket reply into something the form can show.
function formError(err, room) {
  const reason = err.response?.data?.message || err.message;
  const known = {
    'Room already exists': ['room', `“${room}” is taken. Pick another name, or join it if you have the password.`],
    'Room does not exist': ['room', `There’s no room called “${room}”. Check the spelling, capitals and spaces.`],
    'Incorrect password': ['password', 'That isn’t the password for this room.'],
    'Invalid room or password': [
      'form',
      'That name and password don’t open a room. Check the spelling, capitals and spaces in both.',
    ],
    'Server error': ['form', 'The server hit a problem. Try again in a minute.'],
  };
  const [field, message] = known[reason] || ['form', 'Can’t reach the server. Check your connection and try again.'];
  return Object.assign(new Error(message), { field });
}

function App() {
  const [form, setForm] = useState({ room: '', password: '', username: '' });
  const [session, setSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [online, setOnline] = useState(socket.connected);
  const [lost, setLost] = useState(false);
  const openRoom = useRef(null);

  // Wake the API while the form is being filled in, so joining feels quicker.
  // The Socket.IO handshake is the one address there that answers a plain GET.
  useEffect(() => {
    fetch(`${API_URL}/socket.io/?EIO=4&transport=polling`, { mode: 'no-cors' }).catch(() => {});
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setOnline(true);
      // The server forgets who was in which room when a connection drops.
      if (openRoom.current) socket.emit('joinRoom', openRoom.current);
    };
    const onDisconnect = () => setOnline(false);
    const onHistory = (history) => {
      const known = new Set(history.map((msg) => msg._id));
      setMessages((prev) => [...history, ...prev.filter((msg) => !known.has(msg._id))]);
      setLost(false);
    };
    const onMessage = (msg) => {
      if (msg.room === openRoom.current?.room) setMessages((prev) => [...prev, msg]);
    };
    // Inside a room this can only mean that rejoining after a dropped connection failed.
    const onRefused = () => setLost(true);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('previousMessages', onHistory);
    socket.on('receiveMessage', onMessage);
    socket.on('errorMessage', onRefused);
    // The socket can connect before this effect runs, so catch up.
    setOnline(socket.connected);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('previousMessages', onHistory);
      socket.off('receiveMessage', onMessage);
      socket.off('errorMessage', onRefused);
    };
  }, []);

  // Resolves once the server has let this socket in and sent the history.
  const enter = (room, password) =>
    new Promise((resolve, reject) => {
      const settle = (done) => (reply) => {
        clearTimeout(timer);
        socket.off('previousMessages', allowed);
        socket.off('errorMessage', refused);
        done(reply);
      };
      const allowed = settle(() => resolve());
      const refused = settle((reason) => {
        openRoom.current = null;
        reject(new Error(reason));
      });
      const timer = setTimeout(() => refused('timeout'), TIMEOUT);

      socket.on('previousMessages', allowed);
      socket.on('errorMessage', refused);

      setMessages([]);
      openRoom.current = { room, password };
      if (socket.connected) socket.emit('joinRoom', openRoom.current);
    });

  const joinRoom = async ({ room, password, username }, created = false) => {
    try {
      const res = await axios.post(`${API_URL}/check-room`, { room, password }, { timeout: TIMEOUT });
      if (!res.data.success) throw new Error('Invalid room or password');
      await enter(room, password);
    } catch (err) {
      throw formError(err, room);
    }
    const name = username.trim();
    changeScreen(() => {
      setForm({ room, password: '', username: name });
      setSession({ room, username: name, created });
    });
  };

  const createRoom = async (values) => {
    const room = values.room.trim();
    try {
      await axios.post(`${API_URL}/register`, { room, password: values.password }, { timeout: TIMEOUT });
    } catch (err) {
      throw formError(err, room);
    }
    try {
      await joinRoom({ ...values, room }, true);
    } catch (err) {
      const message = `“${room}” was created, but it didn’t open. Try joining it.`;
      throw Object.assign(new Error(message), { created: true });
    }
  };

  const leaveRoom = () => {
    openRoom.current = null;
    // There is no "leave" event on the server. Reconnecting takes us out of the room.
    socket.disconnect().connect();
    changeScreen(() => {
      setSession(null);
      setMessages([]);
      setLost(false);
    });
  };

  const sendMessage = (message) => {
    socket.emit('sendMessage', { room: session.room, username: session.username, message });
  };

  if (!session) {
    return <JoinScreen initial={form} onJoin={joinRoom} onCreate={createRoom} />;
  }

  return (
    <ChatScreen
      {...session}
      messages={messages}
      online={online}
      lost={lost}
      onSend={sendMessage}
      onLeave={leaveRoom}
    />
  );
}

export default App;
