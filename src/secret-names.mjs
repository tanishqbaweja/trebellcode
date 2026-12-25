import { SECRET_FLAGS, secretsIn } from "./people-secrets.mjs";

// What counts as a secret in a name, an option or a value that a person gives a harness or a server, by how it is named and how it is written.
// Nothing here needs Node: the window reads it too, as it takes what was pasted for a server apart (CONNECT-SERVER-01).

const SECRET_ENV_KEY=/(?:^|_)(?:api_?key|token|secret|password|credential|authorization|cookie)(?:$|_)/i;
export function isSecretEnvironmentName(value){return SECRET_ENV_KEY.test(String(value||""))}
export function isSecretCliFlag(value){return SECRET_FLAGS.has(String(value||"").trim().toLowerCase())}
export function isSecretCliArgument(value){return /^--(?:api-key|token|password|secret|credential)(?:=|$)/i.test(String(value||"").trim())}

// A toolchain value that carries a credential although its name does not: a URL with userinfo (https://user:pass@host, or a token
// as the user); a connect string's user/password@ (jdbc:oracle:thin:scott/tiger@//db:1521/svc); or a setting whose name holds one
// of these words anywhere, whatever its case, as documented credential settings do (-Dhttps.proxyPassword, -Daws.secretKey,
// -Dsonar.login, -Dnewrelic.config.license_key, an OpenTelemetry Authorization header) and a C define or a Go -X flag can
// (-DSENTRY_AUTH_TOKEN=, -X=main.apiToken=). A setting's name is the run of letters, digits, _, . and - before its =, so a path's
// words (--sysroot=/opt/keys/sdk) are not one. environment-manager.mjs checks a remote host's values the same way.
export const CREDENTIAL_SETTING_WORDS=Object.freeze(["pass","pwd","secret","token","credential","key","login","auth"]);
const URL_USERINFO=/[a-z][a-z0-9+.-]*:\/\/[^\s/?#@]+@/i;
const CREDENTIAL_SETTING=new RegExp("(?:"+CREDENTIAL_SETTING_WORDS.join("|")+")[A-Za-z0-9_.-]*=","i");
// The user starts the value or follows a space, :, =, a comma or ;, and neither part holds a / or \. An absolute path's folder
// before an @ (/opt/homebrew/opt/openssl@3) follows a /, so it passes; a relative path's (-Ivendor/openssl@3/include,
// src:lib/vendor@1) and one past a space in its path (/home/me/My Projects/openssl@3) read as user/password@, and the value is dropped.
const CONNECT_USERINFO=/(?:^|[ \t\n\r\v\f:=,;])[^ \t\n\r\v\f/\\:=,;@]+\/[^ \t\n\r\v\f/\\@]+@/;
export function carriesCredentials(value){const text=String(value??"");return URL_USERINFO.test(text)||CREDENTIAL_SETTING.test(text)||CONNECT_USERINFO.test(text)}

/** Whether a value holds a secret, by its form alone. */
export const holdsSecret=value=>carriesCredentials(value)||secretsIn(String(value??"")).length>0;
