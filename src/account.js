// Signing in and out. Supabase keeps the passwords; the app never stores them.
import { field, h, openForm, toast } from './dom.js';
import { auth, openDemo } from './store.js';
import { sampleEvents } from './sample.js';

const here = () => location.origin + location.pathname;

function explain(error) {
  if (error.code === 'invalid_credentials') return 'That email and password do not match.';
  if (error.code === 'email_not_confirmed') return 'Open the link in the email we sent you first.';
  if (error.code === 'over_email_send_rate_limit') return 'Too many emails were sent. Try again in an hour.';
  if (error.name === 'AuthRetryableFetchError') return 'No internet. Check the connection, then try again.';
  return error.message;
}

const email = () => field('Email', { name: 'email', type: 'email', autocomplete: 'email' });

function signIn() {
  const sheet = openForm({
    title: 'Sign in',
    action: 'Sign in',
    body: [
      email(),
      field('Password', { name: 'password', type: 'password', autocomplete: 'current-password' }),
      h('button.link', { type: 'button', onclick: () => { sheet.close(); forgot(); } }, 'Forgot password'),
    ],
    save: async ({ email: address, password }) => {
      const { error } = await auth.signInWithPassword({ email: address.trim(), password });
      if (error) return explain(error);
      location.reload();
      return null;
    },
  });
}

function signUp() {
  openForm({
    title: 'Create account',
    action: 'Create account',
    body: [
      email(),
      field('Password', { name: 'password', type: 'password', autocomplete: 'new-password' }, 'At least 8 characters.'),
    ],
    save: async ({ email: address, password }) => {
      if (password.length < 8) return 'Use at least 8 characters for the password.';
      const { data, error } = await auth.signUp({
        email: address.trim(), password, options: { emailRedirectTo: here() },
      });
      if (error) return explain(error);
      if (data.session) location.reload();
      else toast('Open the link in the email we sent you, then sign in.');
      return null;
    },
  });
}

function forgot() {
  openForm({
    title: 'Forgot password',
    action: 'Send reset link',
    done: 'If that email has an account, a reset link is on its way.',
    body: email(),
    save: async ({ email: address }) => {
      const { error } = await auth.resetPasswordForEmail(address.trim(), { redirectTo: here() });
      return error ? explain(error) : null;
    },
  });
}

// Opening the reset link signs the owner in and fires this event.
auth.onAuthStateChange((event) => {
  if (event !== 'PASSWORD_RECOVERY') return;
  setTimeout(() => openForm({
    title: 'New password',
    action: 'Save password',
    done: 'Password saved.',
    body: field('New password', { name: 'password', type: 'password', autocomplete: 'new-password' }, 'At least 8 characters.'),
    save: async ({ password }) => {
      if (password.length < 8) return 'Use at least 8 characters for the password.';
      const { error } = await auth.updateUser({ password });
      return error ? explain(error) : null;
    },
  }), 0);
});

export async function signOut() {
  await auth.signOut({ scope: 'local' });
  location.reload();
}

export function welcome() {
  return h('section.welcome', {},
    h('p.brand', {}, 'Panaderya POS'),
    h('h1', {}, 'Run your bakery from your phone.'),
    h('p', {}, 'Record sales, GCash, utang and ingredients, and show your QR code when customers pay. Your records are saved online, so you can open them on any phone.'),
    h('button.primary', { type: 'button', onclick: signUp }, 'Create account'),
    h('button', { type: 'button', onclick: signIn }, 'Sign in'),
    h('button.link', { type: 'button', onclick: () => openDemo(sampleEvents()) }, 'Try a sample bakery'));
}
