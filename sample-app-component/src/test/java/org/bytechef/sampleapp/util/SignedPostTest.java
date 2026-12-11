package org.bytechef.sampleapp.util;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.LinkedHashMap;
import java.util.Map;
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
}
