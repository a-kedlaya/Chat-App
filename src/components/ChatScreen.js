import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import colorFor from '../colorFor';
import KeyTag, { LONGEST_NAME } from './KeyTag';

const GROUP_WINDOW = 5 * 60 * 1000;
const NEAR_BOTTOM = 80;

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function dayLabel(date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

// Runs of messages from one person share a name and a time.
function groupMessages(messages) {
  const groups = [];
  messages.forEach((msg, index) => {
    const time = msg.timestamp ? new Date(msg.timestamp) : null;
    const last = groups[groups.length - 1];
    const newDay = time && last?.time?.toDateString() !== time.toDateString();

    if (last && !newDay && last.username === msg.username && !(time - last.time > GROUP_WINDOW)) {
      last.messages.push(msg);
      last.time = time;
    } else {
      groups.push({
        id: msg._id || index,
        username: msg.username,
        messages: [msg],
        time,
        day: newDay ? dayLabel(time) : null,
      });
    }
  });
  return groups;
}

function Avatar({ name }) {
  return (
    <span className="avatar" data-color={colorFor(name)} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

// Memoised so that typing a reply doesn't redraw the whole history.
const Conversation = memo(function Conversation({ messages, username }) {
  return groupMessages(messages).map((group) => {
    const mine = group.username === username;
    return (
      <div key={group.id}>
        {group.day && <h2 className="day">{group.day}</h2>}
        <div className={mine ? 'group mine' : 'group'}>
          {!mine && <Avatar name={group.username} />}
          <div className="bubbles">
            <p className={mine ? 'sr-only' : 'author'} data-color={colorFor(group.username)}>
              {mine ? 'You' : group.username}
            </p>
            {group.messages.map((msg, index) => (
              <p className="bubble" key={msg._id || index}>
                {msg.message}
              </p>
            ))}
            {group.time && (
              <time dateTime={group.time.toISOString()}>{clock.format(group.time)}</time>
            )}
          </div>
        </div>
      </div>
    );
  });
});

function ChatScreen({ room, username, created, messages, online, lost, onSend, onLeave }) {
  const [draft, setDraft] = useState('');
  const [seen, setSeen] = useState(messages.length);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const atBottom = useRef(true);

  const people = [...new Set(messages.map((msg) => msg.username))];
  const unseen = messages.length - seen;
  const canSend = online && !lost && draft.trim() !== '';

  const scrollToEnd = () => {
    logRef.current.scrollTop = logRef.current.scrollHeight;
  };

  // Follow the conversation, unless the reader has scrolled up to older messages.
  useLayoutEffect(() => {
    const mine = messages[messages.length - 1]?.username === username;
    if (atBottom.current || mine) {
      scrollToEnd();
      setSeen(messages.length);
    }
  }, [messages, username]);

  // Stay at the end when the phone keyboard or a longer draft shrinks the log.
  useEffect(() => {
    if (!window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(() => atBottom.current && scrollToEnd());
    observer.observe(logRef.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const input = inputRef.current;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
  }, [draft]);

  // Ready to type straight away, but don't throw a phone keyboard over the chat.
  useEffect(() => {
    if (window.matchMedia('(hover: hover)').matches) inputRef.current.focus();
  }, []);

  const trackScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = logRef.current;
    atBottom.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM;
    if (atBottom.current) setSeen(messages.length);
  };

  const send = (event) => {
    event.preventDefault();
    if (!canSend) return;
    onSend(draft.trim());
    setDraft('');
    inputRef.current.focus();
  };

  const sendOnEnter = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
  };

  return (
    <div className="chat" data-color={colorFor(room)}>
      <header className="side">
        <KeyTag name={room} color={colorFor(room)} />
        <div className="side-text">
          <h1 className={[...room].length > LONGEST_NAME ? 'cut-short' : undefined}>{room}</h1>
          {people.length > 0 && (
            <>
              <h2>Who’s written here</h2>
              <ul className="people">
                {people.map((name) => (
                  <li key={name}>
                    <Avatar name={name} />
                    <span>{name === username ? `${name} (you)` : name}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <button type="button" className="leave" onClick={onLeave}>
          Leave room
        </button>
      </header>

      <main className="talk">
        <p className="banner" role="status">
          {!online && 'Connection lost. Reconnecting…'}
          {online && lost && 'Couldn’t get back into this room. Leave it and join again.'}
        </p>

        <div
          className="log"
          ref={logRef}
          onScroll={trackScroll}
          role="log"
          aria-label={`Messages in ${room}`}
          tabIndex={0}
        >
          {messages.length === 0 && (
            <div className="empty">
              <h2>{created ? 'Room created' : 'No messages yet'}</h2>
              <p>Share the room name and password with the people you want here, then say hello.</p>
            </div>
          )}

          <Conversation messages={messages} username={username} />
        </div>

        <form className="composer" onSubmit={send}>
          {unseen > 0 && (
            <button type="button" className="jump" onClick={scrollToEnd}>
              {unseen === 1 ? '1 new message' : `${unseen} new messages`}
            </button>
          )}
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={sendOnEnter}
            placeholder="Write a message"
            aria-label={`Message ${room}`}
            enterKeyHint="send"
          />
          <button type="submit" className="primary" disabled={!canSend}>
            Send
          </button>
        </form>
      </main>
    </div>
  );
}

export default ChatScreen;
