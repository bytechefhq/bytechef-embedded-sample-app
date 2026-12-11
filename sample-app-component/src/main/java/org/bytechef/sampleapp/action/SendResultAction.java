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

public final class SendResultAction {

    public static final String GROUP = "group";
    public static final String RESULT = "result";
    public static final String STATUS_CODE = "statusCode";

    public static final ModifiableActionDefinition ACTION_DEFINITION = action("sendResult")
        .title("Send result")
        .description("Sends the result of a workflow run, signed, to the sample app.")
        .properties(
            string(GROUP)
                .label("Group")
                .required(true),
            string(RESULT)
                .label("Result")
                .required(true))
        .output(outputSchema(object().properties(integer(STATUS_CODE))))
        .perform(SendResultAction::perform);

    private SendResultAction() {
    }

    public static Map<String, Object> perform(
        Parameters inputParameters, Parameters connectionParameters, ActionContext actionContext) {

        Map<String, String> fields = new LinkedHashMap<>();

        fields.put(GROUP, inputParameters.getRequiredString(GROUP));
        fields.put(RESULT, inputParameters.getRequiredString(RESULT));

        int statusCode = SignedPost.post(
            actionContext, connectionParameters.getRequiredString(SampleAppConnection.BASE_URL),
            connectionParameters.getRequiredString(SampleAppConnection.SIGNING_SECRET),
            "/api/workflow-builder-agent/results", fields);

        return Map.of(STATUS_CODE, statusCode);
    }
}
