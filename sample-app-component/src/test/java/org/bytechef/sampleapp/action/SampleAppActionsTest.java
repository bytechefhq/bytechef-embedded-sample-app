package org.bytechef.sampleapp.action;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;
import org.bytechef.sampleapp.FakeActionContext;
import org.bytechef.sampleapp.connection.SampleAppConnection;
import org.bytechef.sampleapp.util.SignedPost;
import org.junit.jupiter.api.Test;

class SampleAppActionsTest {

    private static final Map<String, String> CONNECTION_VALUES = Map.of(
        SampleAppConnection.BASE_URL, "http://sample.test", SampleAppConnection.SIGNING_SECRET, "whsec_test");

    @Test
    void testSendResultReturnsTheStatusCode() {
        FakeActionContext fakeActionContext = new FakeActionContext(200);

        Map<String, Object> output = SendResultAction.perform(
            FakeActionContext.parameters(
                Map.of(SendResultAction.GROUP, "playground", SendResultAction.RESULT, "done")),
            FakeActionContext.parameters(CONNECTION_VALUES), fakeActionContext.actionContext());

        assertEquals(Map.of(SignedPost.STATUS_CODE, 200), output);
        assertEquals("http://sample.test/api/workflow-builder-agent/results", fakeActionContext.url());
    }

    @Test
    void testSendReplyReturnsTheStatusCode() {
        FakeActionContext fakeActionContext = new FakeActionContext(201);

        Map<String, Object> output = SendReplyAction.perform(
            FakeActionContext.parameters(
                Map.of(SendReplyAction.REQUEST_ID, "request-1", SendReplyAction.REPLY, "Built it.")),
            FakeActionContext.parameters(CONNECTION_VALUES), fakeActionContext.actionContext());

        assertEquals(Map.of(SignedPost.STATUS_CODE, 201), output);
        assertEquals("http://sample.test/api/workflow-builder-agent/replies", fakeActionContext.url());
    }

    @Test
    void testSendReplyFailsWhenTheSampleAppRejectsIt() {
        FakeActionContext fakeActionContext = new FakeActionContext(500);

        assertThrows(
            IllegalStateException.class,
            () -> SendReplyAction.perform(
                FakeActionContext.parameters(
                    Map.of(SendReplyAction.REQUEST_ID, "request-1", SendReplyAction.REPLY, "Built it.")),
                FakeActionContext.parameters(CONNECTION_VALUES), fakeActionContext.actionContext()));
    }
}
