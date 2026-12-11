package org.bytechef.sampleapp.util;

import com.bytechef.component.definition.ActionContext;
import com.bytechef.component.definition.Context.Http;
import com.bytechef.component.definition.Context.Http.Body;
import com.bytechef.component.definition.Context.Http.Response;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public final class SignedPost {

    public static final String SIGNATURE_HEADER = "X-ByteChef-Signature";

    public static final String STATUS_CODE = "statusCode";

    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private static final HexFormat HEX_FORMAT = HexFormat.of();

    private SignedPost() {
    }

    public static String body(Map<String, String> fields) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;

        for (Map.Entry<String, String> field : fields.entrySet()) {
            if (!first) {
                sb.append(',');
            }

            first = false;

            appendString(sb, field.getKey());

            sb.append(':');

            appendString(sb, field.getValue());
        }

        sb.append('}');

        return sb.toString();
    }

    public static String signatureHeader(String secret, long timestampMillis, String body) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);

            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));

            byte[] digest = mac.doFinal((timestampMillis + "." + body).getBytes(StandardCharsets.UTF_8));

            return "t=" + timestampMillis + ",v1=" + HEX_FORMAT.formatHex(digest);
        } catch (NoSuchAlgorithmException | InvalidKeyException exception) {
            throw new IllegalStateException("Could not sign the request", exception);
        }
    }

    public static int post(
        ActionContext actionContext, String baseUrl, String signingSecret, String path, Map<String, String> fields) {

        String body = body(fields);
        String signature = signatureHeader(signingSecret, System.currentTimeMillis(), body);
        String url = (baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl) + path;

        Response response = actionContext.http(
            http -> http.post(url)
                .configuration(Http.ignoreResponseCode(true))
                .header(SIGNATURE_HEADER, signature)
                .body(Body.of(body, "application/json"))
                .execute());

        int statusCode = response.getStatusCode();

        if (statusCode < 200 || statusCode >= 300) {
            throw new IllegalStateException("The sample app answered " + statusCode + " for POST " + path);
        }

        return statusCode;
    }

    private static void appendString(StringBuilder sb, String value) {
        sb.append('"');

        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);

            switch (character) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (character < 0x20) {
                        sb.append("\\u");
                        sb.append(HEX_FORMAT.toHexDigits(character));
                    } else {
                        sb.append(character);
                    }
                }
            }
        }

        sb.append('"');
    }
}
