package org.bytechef.sampleapp.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.bytechef.component.definition.Context.Http.Body;
import java.util.LinkedHashMap;
import java.util.Map;
import org.bytechef.sampleapp.FakeActionContext;
import org.junit.jupiter.api.Test;

class SignedPostTest {

    @Test
    void testSignatureHeaderMatchesTheSampleAppVerifier() {
        Map<String, String> fields = new LinkedHashMap<>();

        fields.put("group", "g");
        fields.put("result", "r");

        String body = SignedPost.body(fields);

        assertEquals("{\"group\":\"g\",\"result\":\"r\"}", body);
        assertEquals(
            "t=1700000000000,v1=ff6bf4f4d320001c8a46247da1ff4a70c30ccb997e6f6a3e27f017784273eb6a",
            SignedPost.signatureHeader("whsec_test", 1700000000000L, body));
    }

    @Test
    void testBodyEscapesQuotesAndNewlines() {
        assertEquals("{\"result\":\"a\\\"b\\nc\"}", SignedPost.body(Map.of("result", "a\"b\nc")));
    }

    @Test
    void testBodyEscapesBackslashAndWhitespaceControls() {
        assertEquals(
            "{\"result\":\"a\\\\b\\r\\t\"}", SignedPost.body(Map.of("result", "a\\b\r\t")));
    }

    @Test
    void testBodyEscapesControlCharactersAndKeepsNonAscii() {
        assertEquals(
            "{\"result\":\"\\u0001\u010d\"}", SignedPost.body(Map.of("result", "\u0001\u010d")));
    }

    @Test
    void testBodyEscapesControlCharactersWithHexLetters() {
        assertEquals("{\"result\":\"\\u001f\"}", SignedPost.body(Map.of("result", "\u001f")));
    }

    @Test
    void testPostSendsTheSignedBodyAndReturnsTheStatusCode() {
        FakeActionContext fakeActionContext = new FakeActionContext(200);

        int statusCode = SignedPost.post(
            fakeActionContext.actionContext(), "http://sample.test", "whsec_test", "/api/results",
            Map.of("result", "done"));

        assertEquals(200, statusCode);
        assertEquals("http://sample.test/api/results", fakeActionContext.url());

        Body body = fakeActionContext.body();

        assertEquals("{\"result\":\"done\"}", body.getContent());
        assertEquals("application/json", body.getMimeType());

        String signature = fakeActionContext.header(SignedPost.SIGNATURE_HEADER);

        assertTrue(signature.matches("t=\\d+,v1=[0-9a-f]{64}"), signature);

        String timestamp = signature.substring(2, signature.indexOf(','));
        long timestampMillis = Long.parseLong(timestamp);
        String expectedSignature = SignedPost.signatureHeader("whsec_test", timestampMillis, "{\"result\":\"done\"}");

        assertEquals(expectedSignature, signature);
    }

    @Test
    void testPostDropsTheTrailingSlashOfTheBaseUrl() {
        FakeActionContext fakeActionContext = new FakeActionContext(204);

        SignedPost.post(
            fakeActionContext.actionContext(), "http://sample.test/", "whsec_test", "/api/results",
            Map.of("result", "done"));

        assertEquals("http://sample.test/api/results", fakeActionContext.url());
    }

    @Test
    void testPostThrowsOnANon2xxStatus() {
        FakeActionContext fakeActionContext = new FakeActionContext(401);

        IllegalStateException exception = assertThrows(
            IllegalStateException.class,
            () -> SignedPost.post(
                fakeActionContext.actionContext(), "http://sample.test", "whsec_test", "/api/results",
                Map.of("result", "done")));

        assertEquals("The sample app answered 401 for POST /api/results", exception.getMessage());
    }

    @Test
    void testPostThrowsOnARedirectStatus() {
        FakeActionContext fakeActionContext = new FakeActionContext(302);

        assertThrows(
            IllegalStateException.class,
            () -> SignedPost.post(
                fakeActionContext.actionContext(), "http://sample.test", "whsec_test", "/api/results",
                Map.of("result", "done")));
    }
}
