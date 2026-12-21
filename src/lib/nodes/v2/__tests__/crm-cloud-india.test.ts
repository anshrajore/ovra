import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("CRM, Project Management, Commerce & Cloud Connectors", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles Airtable, HubSpot, Linear, Jira, and Asana declarative requests", () => {
    const airtable = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.airtable")!.description,
      { operation: "listRecords", baseId: "app123", tableId: "Leads" },
      1,
      (e) => e
    );
    expect(airtable.url).toBe("https://api.airtable.com/v0/app123/Leads");

    const hubspot = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.hubspot")!.description,
      { operation: "createContact", properties: { email: "ceo@ovra.in" } },
      1,
      (e) => e
    );
    expect(hubspot.url).toBe("https://api.hubapi.com/crm/v3/objects/contacts");

    const linear = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.linear")!.description,
      { operation: "graphql", query: "{ issues { nodes { id } } }" },
      1,
      (e) => e
    );
    expect(linear.url).toBe("https://api.linear.app/graphql");

    const jira = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.jira")!.description,
      { operation: "searchIssues", cloudId: "cld_1", jql: "project=OVRA" },
      1,
      (e) => e
    );
    expect(jira.url).toContain("https://api.atlassian.com/ex/jira/cld_1/rest/api/3/search");

    const asana = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.asana")!.description,
      { operation: "listTasks", project: "prj_9" },
      1,
      (e) => e
    );
    expect(asana.url).toContain("https://app.asana.com/api/1.0/tasks");
  });

  it("compiles Trello, ClickUp, Zendesk, Intercom, and Salesforce declarative requests", () => {
    const trello = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.trello")!.description,
      { operation: "listCards", boardId: "brd_1" },
      1,
      (e) => e
    );
    expect(trello.url).toBe("https://api.trello.com/1/boards/brd_1/cards");

    const clickup = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.clickup")!.description,
      { operation: "listTasks", listId: "lst_1" },
      1,
      (e) => e
    );
    expect(clickup.url).toBe("https://api.clickup.com/api/v2/list/lst_1/task");

    const zendesk = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.zendesk")!.description,
      { operation: "listTickets", subdomain: "ovra" },
      1,
      (e) => e
    );
    expect(zendesk.url).toBe("https://ovra.zendesk.com/api/v2/tickets.json");

    const intercom = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.intercom")!.description,
      { operation: "listContacts" },
      1,
      (e) => e
    );
    expect(intercom.url).toBe("https://api.intercom.io/contacts");

    const salesforce = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.salesforce")!.description,
      { operation: "query", instanceHost: "ap1.salesforce.com", q: "SELECT Id FROM Lead" },
      1,
      (e) => e
    );
    expect(salesforce.url).toContain("https://ap1.salesforce.com/services/data/v61.0/query");
  });

  it("compiles Shopify, Twilio, SendGrid, Mailchimp, Cloudflare, Supabase, Pinecone, GitLab, Zoho CRM, and Cashfree", () => {
    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.shopify")!.description,
        { operation: "listOrders", shopDomain: "ovra.myshopify.com" },
        1,
        (e) => e
      ).url
    ).toBe("https://ovra.myshopify.com/admin/api/2024-10/orders.json");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.twilio")!.description,
        { operation: "sendSms", accountSid: "AC123", From: "+1", To: "+91", Body: "Hi" },
        1,
        (e) => e
      ).url
    ).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.sendgrid")!.description,
        { operation: "sendMail", personalizations: [], subject: "Alert" },
        1,
        (e) => e
      ).url
    ).toBe("https://api.sendgrid.com/v3/mail/send");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.mailchimp")!.description,
        { operation: "listAudiences", dc: "us21" },
        1,
        (e) => e
      ).url
    ).toBe("https://us21.api.mailchimp.com/3.0/lists");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.cloudflare")!.description,
        { operation: "listZones" },
        1,
        (e) => e
      ).url
    ).toBe("https://api.cloudflare.com/client/v4/zones");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.supabase")!.description,
        { operation: "selectRows", projectRef: "xyz", table: "workflows" },
        1,
        (e) => e
      ).url
    ).toBe("https://xyz.supabase.co/rest/v1/workflows");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.pinecone")!.description,
        { operation: "query", indexHost: "idx.svc.pinecone.io", topK: 5, vector: [0.1] },
        1,
        (e) => e
      ).url
    ).toBe("https://idx.svc.pinecone.io/query");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.gitlab")!.description,
        { operation: "listIssues", projectId: "42" },
        1,
        (e) => e
      ).url
    ).toBe("https://gitlab.com/api/v4/projects/42/issues");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.zohoCrm")!.description,
        { operation: "listLeads" },
        1,
        (e) => e
      ).url
    ).toBe("https://www.zohoapis.in/crm/v6/Leads");

    expect(
      compileDeclarativeRequest(
        v2NodeRegistry.get("ovra.cashfree")!.description,
        { operation: "createOrder", order_amount: 499, order_currency: "INR" },
        1,
        (e) => e
      ).url
    ).toBe("https://api.cashfree.com/pg/orders");
  });
});
