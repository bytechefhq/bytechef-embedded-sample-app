package org.bytechef.sampleapp;

import static com.bytechef.component.definition.ComponentDsl.component;

import com.bytechef.component.ComponentHandler;
import com.bytechef.component.definition.ComponentCategory;
import com.bytechef.component.definition.ComponentDefinition;
import com.google.auto.service.AutoService;
import org.bytechef.sampleapp.action.SendReplyAction;
import org.bytechef.sampleapp.action.SendResultAction;
import org.bytechef.sampleapp.connection.SampleAppConnection;

@AutoService(ComponentHandler.class)
public class SampleAppComponentHandler implements ComponentHandler {

    private static final ComponentDefinition COMPONENT_DEFINITION = component("sampleApp")
        .title("Sample app")
        .description("Sends workflow results and agent replies back to the sample app.")
        .icon("path:assets/sample-app.svg")
        .categories(ComponentCategory.HELPERS)
        .connection(SampleAppConnection.CONNECTION_DEFINITION)
        .actions(SendResultAction.ACTION_DEFINITION, SendReplyAction.ACTION_DEFINITION);

    @Override
    public ComponentDefinition getDefinition() {
        return COMPONENT_DEFINITION;
    }
}
