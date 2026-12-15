// Creates a Firebase email/password user for 22.
// Usage:  node seed-user.js you@example.com "your-password"
// The password is sent to Firebase only; it is not written anywhere.
const fs = require('fs');
const path = require('path');

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.log('Usage: node seed-user.js <email> <password>');
  process.exit(1);
}
if (password.length < 6) {
  console.error('Firebase needs a password of at least 6 characters.');
  process.exit(1);
}

const cfg = fs.readFileSync(path.join(__dirname, 'firebase-config.js'), 'utf8');
const apiKey = (cfg.match(/apiKey:\s*['"]([^'"]+)['"]/) || [])[1];
if (!apiKey || apiKey.startsWith('PASTE')) {
  console.error('Paste your Firebase config into firebase-config.js first.');
  process.exit(1);
}

(async () => {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: false })
  });
  const body = await res.json();
  if (res.ok) return console.log(`✓ Account created for ${body.email}. You can sign in to 22 now.`);
  const msg = body.error?.message || 'Unknown error';
  const hints = {
    EMAIL_EXISTS: 'That account already exists — just sign in.',
    OPERATION_NOT_ALLOWED: 'Enable Email/Password in Firebase console → Authentication → Sign-in method.',
    CONFIGURATION_NOT_FOUND: 'Turn on Authentication in the Firebase console, then enable Email/Password.'
  };
  console.error(`✗ ${msg}${hints[msg.split(' ')[0]] ? ' — ' + hints[msg.split(' ')[0]] : ''}`);
  process.exit(1);
})();
