"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Key,
  RefreshCw,
  Terminal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type AddOrderTab = "default" | "package" | "custom_comments" | "custom_comments_package";
type CodeLang = "php" | "curl" | "python" | "node";

interface ApiEndpointDoc {
  id: string;
  title: string;
  parameters: Array<{ name: string; description: string }>;
  exampleResponse: string;
}

const API_URL = "https://lacost-smm.com/api/v2";

const ADD_ORDER_TABS: Array<{ key: AddOrderTab; label: string }> = [
  { key: "default", label: "Default" },
  { key: "package", label: "Package" },
  { key: "custom_comments", label: "Custom Comments" },
  { key: "custom_comments_package", label: "Custom Comments Package" },
];

const ADD_ORDER_PARAMS: Record<
  AddOrderTab,
  Array<{ name: string; description: string }>
> = {
  default: [
    { name: "key", description: "Your API key" },
    { name: "action", description: "add" },
    { name: "service", description: "Service ID" },
    { name: "link", description: "Link to page" },
    { name: "quantity", description: "Needed quantity" },
    { name: "runs (optional)", description: "Runs to deliver" },
    { name: "interval (optional)", description: "Interval in minutes" },
  ],
  package: [
    { name: "key", description: "Your API key" },
    { name: "action", description: "add" },
    { name: "service", description: "Service ID" },
    { name: "link", description: "Link to page" },
  ],
  custom_comments: [
    { name: "key", description: "Your API key" },
    { name: "action", description: "add" },
    { name: "service", description: "Service ID" },
    { name: "link", description: "Link to page" },
    { name: "comments", description: "Comments list separated by \\r\\n or \\n" },
  ],
  custom_comments_package: [
    { name: "key", description: "Your API key" },
    { name: "action", description: "add" },
    { name: "service", description: "Service ID" },
    { name: "link", description: "Link to page" },
    { name: "comments", description: "Comments list separated by \\r\\n or \\n" },
  ],
};

const SERVICE_LIST_DOC: ApiEndpointDoc = {
  id: "service_list",
  title: "Service list",
  parameters: [
    { name: "key", description: "Your API key" },
    { name: "action", description: "services" },
  ],
  exampleResponse: `[
  {
    "service": 1,
    "name": "Followers",
    "type": "Default",
    "category": "First Category",
    "rate": "0.90",
    "min": "50",
    "max": "10000",
    "refill": true,
    "cancel": true
  },
  {
    "service": 2,
    "name": "Comments",
    "type": "Custom Comments",
    "category": "Second Category",
    "rate": "8",
    "min": "10",
    "max": "1500",
    "refill": false,
    "cancel": true
  }
]`,
};

const REMAINING_DOCS: ApiEndpointDoc[] = [
  {
    id: "order_status",
    title: "Order status",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "status" },
      { name: "order", description: "Order ID" },
    ],
    exampleResponse: `{
  "charge": "0.27819",
  "start_count": "3572",
  "status": "Partial",
  "remains": "157",
  "currency": "USD"
}`,
  },
  {
    id: "multi_order_status",
    title: "Multiple orders status",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "status" },
      { name: "orders", description: "Order IDs (separated by a comma, up to 100 IDs)" },
    ],
    exampleResponse: `{
  "1": {
    "charge": "0.27819",
    "start_count": "3572",
    "status": "Partial",
    "remains": "157",
    "currency": "USD"
  },
  "10": {
    "error": "Incorrect order ID"
  },
  "100": {
    "charge": "1.44219",
    "start_count": "234",
    "status": "In progress",
    "remains": "10",
    "currency": "USD"
  }
}`,
  },
  {
    id: "create_refill",
    title: "Create refill",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "refill" },
      { name: "order", description: "Order ID" },
    ],
    exampleResponse: `{
  "refill": "1"
}`,
  },
  {
    id: "create_multi_refill",
    title: "Create multiple refill",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "refill" },
      { name: "orders", description: "Order IDs (separated by a comma, up to 100 IDs)" },
    ],
    exampleResponse: `[
  {
    "order": 1,
    "refill": 1
  },
  {
    "order": 2,
    "refill": 2
  },
  {
    "order": 3,
    "refill": {
      "error": "Incorrect order ID"
    }
  }
]`,
  },
  {
    id: "get_refill_status",
    title: "Get refill status",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "refill_status" },
      { name: "refill", description: "Refill ID" },
    ],
    exampleResponse: `{
  "status": "Completed"
}`,
  },
  {
    id: "get_multi_refill_status",
    title: "Get multiple refill status",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "refill_status" },
      { name: "refills", description: "Refill IDs (separated by a comma, up to 100 IDs)" },
    ],
    exampleResponse: `[
  {
    "refill": 1,
    "status": "Completed"
  },
  {
    "refill": 2,
    "status": "Rejected"
  },
  {
    "refill": 3,
    "status": {
      "error": "Refill not found"
    }
  }
]`,
  },
  {
    id: "create_cancel",
    title: "Create cancel",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "cancel" },
      { name: "orders", description: "Order IDs (separated by a comma, up to 100 IDs)" },
    ],
    exampleResponse: `[
  {
    "order": 9,
    "cancel": {
      "error": "Incorrect order ID"
    }
  },
  {
    "order": 2,
    "cancel": 1
  }
]`,
  },
  {
    id: "user_balance",
    title: "User balance",
    parameters: [
      { name: "key", description: "Your API key" },
      { name: "action", description: "balance" },
    ],
    exampleResponse: `{
  "balance": "100.84292",
  "currency": "USD"
}`,
  },
];

function buildCodeSnippet(lang: CodeLang, apiKey: string): string {
  const safeKey = apiKey || "YOUR_API_KEY";
  switch (lang) {
    case "php":
      return `<?php
class Api {
    public $api_url = '${API_URL}';
    public $api_key = '${safeKey}';

    public function order($data) {
        $post = array_merge(['key' => $this->api_key, 'action' => 'add'], $data);
        return json_decode($this->connect($post));
    }

    public function status($order_id) {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'status',
            'order' => $order_id
        ]));
    }

    public function multiStatus($order_ids) {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'status',
            'orders' => implode(',', (array)$order_ids)
        ]));
    }

    public function services() {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'services',
        ]));
    }

    public function refill($order_id) {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'refill',
            'order' => $order_id,
        ]));
    }

    public function cancel($order_ids) {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'cancel',
            'orders' => implode(',', (array)$order_ids),
        ]));
    }

    public function balance() {
        return json_decode($this->connect([
            'key' => $this->api_key,
            'action' => 'balance',
        ]));
    }

    private function connect($post) {
        $ch = curl_init($this->api_url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
        curl_setopt($ch, CURLOPT_POST, 1);
        curl_setopt($ch, CURLOPT_HEADER, 0);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, 0);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($post));
        $result = curl_exec($ch);
        curl_close($ch);
        return $result;
    }
}

$api = new Api();
$services = $api->services();
$balance  = $api->balance();
$order    = $api->order(['service' => 1, 'link' => 'https://instagram.com/username', 'quantity' => 100]);
$status   = $api->status($order->order);`;

    case "curl":
      return `# 1. Service list
curl -X POST "${API_URL}" \\
  -d "key=${safeKey}" \\
  -d "action=services"

# 2. Add order
curl -X POST "${API_URL}" \\
  -d "key=${safeKey}" \\
  -d "action=add" \\
  -d "service=1" \\
  -d "link=https://instagram.com/username" \\
  -d "quantity=100"

# 3. Multiple orders status
curl -X POST "${API_URL}" \\
  -d "key=${safeKey}" \\
  -d "action=status" \\
  -d "orders=1,2,3,4"

# 4. User balance
curl -X POST "${API_URL}" \\
  -d "key=${safeKey}" \\
  -d "action=balance"`;

    case "python":
      return `import requests

API_URL = "${API_URL}"
API_KEY = "${safeKey}"

def call_api(payload):
    res = requests.post(API_URL, data={"key": API_KEY, **payload}, timeout=20)
    return res.json()

print("Services:", call_api({"action": "services"}))
print("Balance:", call_api({"action": "balance"}))
order = call_api({
    "action": "add",
    "service": 1,
    "link": "https://instagram.com/username",
    "quantity": 100,
})
print("New Order:", order)
print("Multi Status:", call_api({"action": "status", "orders": "1,2,3"}))`;

    case "node":
      return `const API_URL = "${API_URL}";
const API_KEY = "${safeKey}";

async function callApi(payload) {
  const body = new URLSearchParams({ key: API_KEY, ...payload });
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  return res.json();
}

const balance = await callApi({ action: "balance" });
const order = await callApi({
  action: "add",
  service: "1",
  link: "https://instagram.com/username",
  quantity: "100",
});
const multiStatus = await callApi({ action: "status", orders: "1,2,3" });
console.log({ balance, order, multiStatus });`;
  }
}

export default function UserApiDocsPage() {
  const [myApiKey, setMyApiKey] = useState("");
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addOrderTab, setAddOrderTab] = useState<AddOrderTab>("default");
  const [exampleOpen, setExampleOpen] = useState(false);
  const [exampleLang, setExampleLang] = useState<CodeLang>("php");

  const fetchMyApiKey = async () => {
    try {
      const res = await fetch("/api/auth/api-key", { credentials: "same-origin" });
      const data = await res.json();
      if (data.success && data.apiKey) {
        setMyApiKey(data.apiKey);
      }
    } catch (err) {
      console.error("Failed to fetch user API key", err);
    }
  };

  useEffect(() => {
    fetchMyApiKey();
  }, []);

  const handleRegenerateKey = async () => {
    if (!confirm("Are you sure you want to generate a new API key? Your old key will stop working.")) {
      return;
    }
    setGeneratingKey(true);
    try {
      const res = await fetch("/api/auth/api-key", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (data.success && data.apiKey) {
        setMyApiKey(data.apiKey);
      }
    } catch (err) {
      console.error("Failed to regenerate API key", err);
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch (err) {
      console.error("Copy failed", err);
    }
  };

  const renderEndpointSection = (
    doc: ApiEndpointDoc,
    headerExtra?: React.ReactNode
  ) => (
    <section
      key={doc.id}
      className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-5 sm:p-6 shadow-xl space-y-4"
    >
      <div className="space-y-3 border-b border-zinc-800/80 pb-3.5">
        <h2 className="text-lg sm:text-xl font-extrabold text-white">{doc.title}</h2>
        {headerExtra}
      </div>

      {/* Parameters Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-zinc-900/90 border-b border-zinc-800 text-gray-400">
            <tr>
              <th className="px-4 py-2.5 font-bold w-1/3">Parameters</th>
              <th className="px-4 py-2.5 font-bold">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {doc.parameters.map((param) => (
              <tr key={`${doc.id}-${param.name}`} className="hover:bg-zinc-900/40 transition-colors">
                <td className="px-4 py-2.5 font-mono font-bold text-[#00df82] whitespace-nowrap">
                  {param.name}
                </td>
                <td className="px-4 py-2.5 text-gray-200">{param.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Example Response */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-300">Example response</span>
          <button
            type="button"
            onClick={() => handleCopy(doc.exampleResponse, `resp-${doc.id}`)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-gray-300 hover:text-white cursor-pointer transition-colors"
          >
            {copiedId === `resp-${doc.id}` ? (
              <>
                <Check className="size-3 text-[#00df82]" />
                <span className="text-[#00df82]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="size-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 font-mono text-xs text-gray-200 overflow-x-auto leading-relaxed">
          {doc.exampleResponse}
        </pre>
      </div>
    </section>
  );

  const activeSnippet = buildCodeSnippet(exampleLang, myApiKey);

  return (
    <div dir="ltr" className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 text-white text-left">
      {/* Top API Specification Card */}
      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-5 sm:p-7 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-emerald-950/60 border border-[#00df82]/40 flex items-center justify-center text-[#00df82]">
              <Code2 className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white tracking-tight">API</h1>
              <p className="text-xs text-gray-400">
                <span className="text-[#00df82] font-bold">Smm</span> Lacost — Reseller API v2 Documentation
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => setExampleOpen(true)}
            className="h-10 px-4 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-xs sm:text-sm rounded-xl cursor-pointer shadow-lg shadow-[#00df82]/20 w-fit"
          >
            <Terminal className="size-4 mr-1.5" />
            Example
          </Button>
        </div>

        {/* Summary Overview Table */}
        <div className="overflow-x-auto rounded-xl border border-zinc-800">
          <table className="w-full text-left text-xs sm:text-sm">
            <tbody className="divide-y divide-zinc-800/80">
              <tr className="hover:bg-zinc-900/40">
                <th className="px-4 py-3 font-bold text-gray-400 w-1/3 bg-zinc-900/50">
                  HTTP Method
                </th>
                <td className="px-4 py-3 font-mono font-bold text-[#00df82]">POST</td>
              </tr>
              <tr className="hover:bg-zinc-900/40">
                <th className="px-4 py-3 font-bold text-gray-400 bg-zinc-900/50">
                  API URL
                </th>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-white break-all">{API_URL}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(API_URL, "api-url")}
                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-gray-300 hover:text-white cursor-pointer shrink-0"
                      title="Copy API URL"
                    >
                      {copiedId === "api-url" ? (
                        <Check className="size-3.5 text-[#00df82]" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
              <tr id="account-api-key" className="hover:bg-zinc-900/40">
                <th className="px-4 py-3 font-bold text-gray-400 bg-zinc-900/50">
                  API Key
                </th>
                <td className="px-4 py-3 space-y-2">
                  <div className="text-gray-200">
                    Get an API key on the{" "}
                    <a
                      href="#account-api-key"
                      onClick={(e) => {
                        e.preventDefault();
                        if (!myApiKey) fetchMyApiKey();
                      }}
                      className="text-[#00df82] hover:underline font-semibold"
                    >
                      Account
                    </a>{" "}
                    page
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-xs text-white max-w-full">
                      <Key className="size-3.5 text-[#00df82] shrink-0" />
                      <span className="truncate">{myApiKey || "Loading API key..."}</span>
                    </div>
                    <button
                      type="button"
                      disabled={!myApiKey}
                      onClick={() => handleCopy(myApiKey, "api-key")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-gray-200 cursor-pointer disabled:opacity-40"
                    >
                      {copiedId === "api-key" ? (
                        <>
                          <Check className="size-3.5 text-[#00df82]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={generatingKey}
                      onClick={handleRegenerateKey}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-gray-200 cursor-pointer disabled:opacity-40"
                      title="Generate new API key"
                    >
                      <RefreshCw className={`size-3.5 ${generatingKey ? "animate-spin text-[#00df82]" : ""}`} />
                      <span>New Key</span>
                    </button>
                  </div>
                </td>
              </tr>
              <tr className="hover:bg-zinc-900/40">
                <th className="px-4 py-3 font-bold text-gray-400 bg-zinc-900/50">
                  Response format
                </th>
                <td className="px-4 py-3 font-mono font-bold text-white">JSON</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 1. Service list */}
      {renderEndpointSection(SERVICE_LIST_DOC)}

      {/* 2. Add order (with Default / Package / Custom Comments / Custom Comments Package tabs) */}
      {renderEndpointSection(
        {
          id: "add_order",
          title: "Add order",
          parameters: ADD_ORDER_PARAMS[addOrderTab],
          exampleResponse: `{
  "order": 23501
}`,
        },
        <div className="flex flex-wrap gap-1.5">
          {ADD_ORDER_TABS.map((tab) => {
            const active = addOrderTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setAddOrderTab(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#00df82] text-black border-[#00df82]"
                    : "bg-zinc-900 text-gray-300 border-zinc-800 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 3..10 Remaining Endpoints */}
      {REMAINING_DOCS.map((doc) => renderEndpointSection(doc))}

      {/* Bottom Example Button */}
      <div className="flex justify-start pt-1 pb-4">
        <Button
          type="button"
          onClick={() => setExampleOpen(true)}
          className="h-11 px-6 bg-[#00df82] hover:bg-[#10e57a] text-black font-extrabold text-sm rounded-xl cursor-pointer shadow-lg shadow-[#00df82]/25"
        >
          <Terminal className="size-4 mr-2" />
          Example
        </Button>
      </div>

      {/* Code Example Modal */}
      <Dialog open={exampleOpen} onOpenChange={setExampleOpen}>
        <DialogContent
          dir="ltr"
          className="max-w-3xl bg-zinc-950 border-zinc-800 p-5 sm:p-6 rounded-2xl shadow-2xl text-white text-left"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="size-8 rounded-lg bg-emerald-950/60 border border-[#00df82]/40 flex items-center justify-center text-[#00df82]">
                <Terminal className="size-4" />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-white">API Code Example</h3>
                <p className="text-xs text-gray-400 font-mono">{API_URL}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExampleOpen(false)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "php", label: "PHP" },
                  { key: "curl", label: "cURL" },
                  { key: "python", label: "Python" },
                  { key: "node", label: "Node.js" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setExampleLang(item.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    exampleLang === item.key
                      ? "bg-[#00df82] text-black border-[#00df82]"
                      : "bg-zinc-900 text-gray-300 border-zinc-800 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(activeSnippet, "modal-code")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white cursor-pointer"
            >
              {copiedId === "modal-code" ? (
                <>
                  <Check className="size-3.5 text-[#00df82]" />
                  <span className="text-[#00df82]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>

          <pre className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 font-mono text-xs text-gray-200 overflow-x-auto max-h-[60vh] overflow-y-auto leading-relaxed">
            {activeSnippet}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
