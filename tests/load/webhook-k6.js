import http from "k6/http";
import { check } from "k6";

// Target: 250 RPS webhook ingestion with p95 < 150ms and < 1% non-rate-limited errors
export const options = {
  scenarios: {
    webhook_ingest: {
      executor: "constant-arrival-rate",
      rate: 250,
      timeUnit: "1s",
      duration: "30s",
      preAllocatedVUs: 50,
      maxVUs: 200,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<150"],
    http_req_failed: ["rate<0.01"],
  },
};

export default function () {
  const payload = JSON.stringify({
    event: "payment.captured",
    amount: 50000,
    currency: "INR",
  });
  const res = http.post("http://localhost:3000/api/v1/webhooks/trig_load_test", payload, {
    headers: {
      "Content-Type": "application/json",
      "x-idempotency-key": `k6_${__VU}_${__ITER}`,
    },
  });
  check(res, {
    "accepted (202/200/429)": (r) => [200, 202, 429].includes(r.status),
  });
}
