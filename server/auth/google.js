import { OAuth2Client } from "google-auth-library";

export function createGoogleAuth(
  config,
  client = new OAuth2Client({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.callbackUrl,
  }),
) {
  return {
    async authorization(state, nonce) {
      const { codeVerifier, codeChallenge } =
        await client.generateCodeVerifierAsync();
      const url = client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        access_type: "online",
        prompt: "select_account",
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
      });
      return { url, codeVerifier };
    },
    async authenticate(code, codeVerifier, nonce) {
      const { tokens } = await client.getToken({ code, codeVerifier });
      if (!tokens.id_token) throw new Error("Missing ID token");
      // The Google library verifies signature, audience, issuer and expiration.
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: config.clientId,
      });
      const claims = ticket.getPayload();
      if (
        typeof claims?.sub !== "string" ||
        !claims.sub ||
        typeof claims.email !== "string" ||
        !claims.email ||
        claims.email_verified !== true ||
        claims.nonce !== nonce
      ) {
        throw new Error("Invalid Google identity");
      }
      return {
        sub: claims.sub,
        email: claims.email,
        name:
          typeof claims.name === "string" && claims.name
            ? claims.name
            : claims.email,
      };
    },
  };
}
