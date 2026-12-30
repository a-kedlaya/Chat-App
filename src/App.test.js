import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import io from 'socket.io-client';
import App from './App';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

jest.mock('socket.io-client', () => {
  const handlers = {};
  const socket = {
    connected: true,
    sent: [],
    on: (event, fn) => (handlers[event] = [...(handlers[event] || []), fn]),
    off: (event, fn) => (handlers[event] = handlers[event].filter((other) => other !== fn)),
    emit: (...args) => socket.sent.push(args),
    receive: (event, data) => (handlers[event] || []).forEach((fn) => fn(data)),
  };
  return { __esModule: true, default: () => socket };
});

const socket = io();

beforeEach(() => {
  socket.sent = [];
  global.fetch = () => Promise.resolve();
  window.matchMedia = (query) => ({ matches: query.includes('reduced-motion') });
});

function fillForm() {
  userEvent.type(screen.getByLabelText('Room name'), 'hostel-202');
  userEvent.type(screen.getByLabelText('Room password'), 'secret');
  userEvent.type(screen.getByLabelText('Your name'), 'Abhiram');
}

test('asks for missing details before contacting the server', () => {
  render(<App />);
  userEvent.click(screen.getByRole('button', { name: 'Join room' }));

  expect(screen.getByText('Enter the room name.')).toBeInTheDocument();
  expect(screen.getByText('Enter the room password.')).toBeInTheDocument();
  expect(screen.getByLabelText('Room name')).toHaveFocus();
  expect(axios.post).not.toHaveBeenCalled();
});

test('explains why a room did not open', async () => {
  axios.post.mockRejectedValue({ response: { data: { message: 'Invalid room or password' } } });
  render(<App />);
  fillForm();
  userEvent.click(screen.getByRole('button', { name: 'Join room' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('don’t open a room');
  expect(screen.getByRole('button', { name: 'Join room' })).toBeEnabled();
});

test('opens a room, shows its messages and sends a reply', async () => {
  axios.post.mockResolvedValue({ data: { success: true } });
  render(<App />);
  fillForm();
  userEvent.click(screen.getByRole('button', { name: 'Join room' }));
  await waitFor(() =>
    expect(socket.sent).toEqual([['joinRoom', { room: 'hostel-202', password: 'secret' }]])
  );

  await act(async () =>
    socket.receive('previousMessages', [
      { _id: '1', room: 'hostel-202', username: 'Priya', message: 'Dinner?', timestamp: '2026-01-05T14:00:00Z' },
    ])
  );
  expect(screen.getByText('Dinner?')).toBeInTheDocument();

  userEvent.type(screen.getByLabelText('Message hostel-202'), 'On my way{enter}');
  expect(socket.sent[1]).toEqual([
    'sendMessage',
    { room: 'hostel-202', username: 'Abhiram', message: 'On my way' },
  ]);

  act(() => {
    socket.receive('receiveMessage', { _id: '2', room: 'hostel-202', username: 'Abhiram', message: 'On my way' });
    socket.receive('receiveMessage', { _id: '3', room: 'another-room', username: 'Priya', message: 'Wrong room' });
  });
  expect(screen.getByText('On my way')).toBeInTheDocument();
  expect(screen.queryByText('Wrong room')).not.toBeInTheDocument();
});
