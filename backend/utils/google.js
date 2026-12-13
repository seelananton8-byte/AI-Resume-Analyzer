const { OAuth2Client } = require("google-auth-library");

// The audience (our Google client id) is passed when each token is verified
const client = new OAuth2Client();

// Checks the signature, expiry, issuer and that the token was made for our app.
// Returns the token payload, or throws when the token is not valid.
async function verifyGoogleIdToken(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured");

  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  return ticket.getPayload();
}

module.exports = { verifyGoogleIdToken };
