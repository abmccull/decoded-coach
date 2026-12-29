import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSalesLead,
  normalizeCloseOpportunity,
  summarizeCloseOpportunities
} from "../scripts/coach/sales-filter.mjs";

const config = {
  excludeLeadStatuses: ["Client", "DO NOT CONTACT"],
  excludeCustomFieldValues: [{ field: "Customer type", values: ["Client"] }],
  includePipelineNames: ["Sales"],
  includeCustomerTypes: ["Contractor"],
  strictRequireSalesPipeline: false,
  strictRequireCustomerType: false
};

describe("Close opportunity normalization", () => {
  it("marks won, lost, and active opportunities", () => {
    assert.equal(normalizeCloseOpportunity({ status_type: "won", date_won: "2026-05-01" }).is_won, true);
    assert.equal(normalizeCloseOpportunity({ status_type: "lost", date_lost: "2026-05-02" }).is_lost, true);
    assert.equal(normalizeCloseOpportunity({ status_type: "active" }).close_signal, "open");
  });

  it("prefers active sales-pipeline opportunities when summarizing", () => {
    const summary = summarizeCloseOpportunities(
      [
        { id: "lost", status_type: "lost", pipeline_name: "Sales", value: 9000, date_updated: "2026-05-01" },
        { id: "open", status_type: "active", pipeline_name: "Sales", value: 4000, date_updated: "2026-05-03" }
      ],
      { preferredPipelines: ["Sales"] }
    );
    assert.equal(summary.primary_opportunity.id, "open");
    assert.equal(summary.has_active_opportunity, true);
    assert.equal(summary.won_count, 0);
    assert.equal(summary.lost_count, 1);
  });
});

describe("sales lead filter", () => {
  it("excludes clients and missing leads", () => {
    assert.deepEqual(isSalesLead(null, config), { include: false, reason: "missing_lead" });
    assert.equal(isSalesLead({ status_label: "Client", custom: {} }, config).include, false);
    assert.equal(isSalesLead({ status_label: "Qualified", custom: { "Customer type": "Client" } }, config).include, false);
  });

  it("includes non-client sales leads and records the matching signals", () => {
    const decision = isSalesLead(
      {
        status_label: "Qualified",
        custom: { "Customer type": "Contractor", "Lead Source Tier": "Warm" },
        opportunities: [{ pipeline_name: "Sales", status_type: "active" }]
      },
      config
    );
    assert.equal(decision.include, true);
    assert.match(decision.reason, /sales_pipeline/);
    assert.match(decision.reason, /customer_type:Contractor/);
  });

  it("honors strict pipeline and customer-type requirements", () => {
    const strict = { ...config, strictRequireSalesPipeline: true, strictRequireCustomerType: true };
    assert.equal(
      isSalesLead({ status_label: "Qualified", custom: { "Customer type": "Contractor" }, opportunities: [] }, strict).reason,
      "strict_no_sales_pipeline_opportunity"
    );
    assert.match(
      isSalesLead(
        {
          status_label: "Qualified",
          custom: { "Customer type": "Homeowner" },
          opportunities: [{ pipeline_name: "Sales" }]
        },
        strict
      ).reason,
      /strict_customer_type_not_allowed/
    );
  });
});
