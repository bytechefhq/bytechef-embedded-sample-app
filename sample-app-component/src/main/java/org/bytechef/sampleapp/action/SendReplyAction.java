package org.bytechef.sampleapp.action;

import static com.bytechef.component.definition.ComponentDsl.action;
import static com.bytechef.component.definition.ComponentDsl.integer;
import static com.bytechef.component.definition.ComponentDsl.object;
import static com.bytechef.component.definition.ComponentDsl.outputSchema;
import static com.bytechef.component.definition.ComponentDsl.string;

import com.bytechef.component.definition.ActionContext;
import com.bytechef.component.definition.ComponentDsl.ModifiableActionDefinition;
import com.bytechef.component.definition.Parameters;
import java.util.LinkedHashMap;
import java.util.Map;
import org.bytechef.sampleapp.connection.SampleAppConnection;
import org.bytechef.sampleapp.util.SignedPost;

public final class SendReplyAction {

    public static final String REPLY = "reply";
    public static final String STATUS_CODE = "statusCode";
    public static final String REQUEST_ID = "requestId";

    public static final ModifiableActionDefinition ACTION_DEFINITION = action("sendReply")
        .title("Send reply")
        .description("Sends the agent's reply to a request, signed, to the sample app.")
        .properties(
            string(REQUEST_ID)
                .label("Request ID")
                .required(true),
            string(REPLY)
                .label("Reply")
                .required(true))
        .output(outputSchema(object().properties(integer(STATUS_CODE))))
        .perform(SendReplyAction::perform);

    private SendReplyAction() {
    }

    public static Map<String, Object> perform(
        Parameters inputParameters, Parameters connectionParameters, ActionContext actionContext) {

        Map<String, String> fields = new LinkedHashMap<>();

        fields.put(REQUEST_ID, inputParameters.getRequiredString(REQUEST_ID));
        fields.put(REPLY, inputParameters.getRequiredString(REPLY));

        int statusCode = SignedPost.post(
            actionContext, connectionParameters.getRequiredString(SampleAppConnection.BASE_URL),
            connectionParameters.getRequiredString(SampleAppConnection.SIGNING_SECRET),
            "/api/workflow-builder-agent/replies", fields);

        return Map.of(STATUS_CODE, statusCode);
    }
}
