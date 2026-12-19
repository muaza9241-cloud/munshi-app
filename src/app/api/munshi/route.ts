import { NextRequest, NextResponse } from "next/server";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitBuckets = new Map<string, number[]>();

const BUSY_URDU_REPLY = "منشی ابھی تھوڑا مصروف ہے، ذرا دوبارہ کوشش کریں۔";

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitBuckets.get(key) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);
  return false;
}

const OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "find_customer",
      description:
        "Search shop customers by name (fuzzy). Always pass both the spoken name and an English/Roman transliteration in english_name when spoken in Urdu (e.g. name='عمران ورکشاپ', english_name='Imran Workshop'). Returns matching customer IDs, names, and credit limits without phone numbers.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Customer name or partial name spoken by the shopkeeper.",
          },
          english_name: {
            type: "string",
            description:
              "Optional Roman/English transliteration of the customer name (e.g. 'Imran Workshop', 'Haji Abdul Rehman').",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_customers",
      description:
        "List all shop customers with their names and current balances (no phone numbers). Use when the user asks who all customers are, e.g. 'سب گاہک بتاؤ' or 'جو ہیں ان کو بتاؤ'.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_balance",
      description:
        "Get the current non-voided udhaar balance of a customer by customer_id.",
      parameters: {
        type: "object",
        properties: {
          customer_id: {
            type: "string",
            description: "Customer UUID from find_customer.",
          },
        },
        required: ["customer_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_history",
      description: "Get recent non-voided ledger entries for a customer.",
      parameters: {
        type: "object",
        properties: {
          customer_id: {
            type: "string",
            description: "Customer UUID from find_customer.",
          },
          limit: {
            type: "integer",
            description: "Max entries to return (default 5).",
          },
        },
        required: ["customer_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_stock",
      description:
        "Search inventory items by name or category to check current stock and sell price.",
      parameters: {
        type: "object",
        properties: {
          item: {
            type: "string",
            description: "Item name or partial name.",
          },
          english_name: {
            type: "string",
            description: "Optional Roman/English transliteration of the item name.",
          },
        },
        required: ["item"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_today_summary",
      description:
        "Get today's shop summary: cash sales, udhaar given, payments received, expenses, and low-stock item count.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_top_debtors",
      description: "List up to 5 customers who owe the highest udhaar balances.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_udhaar",
      description:
        "Propose adding an udhaar (credit) entry for a customer. Creates a PENDING ACTION for confirmation; does NOT write directly.",
      parameters: {
        type: "object",
        properties: {
          customer_id: { type: "string", description: "Exact customer UUID." },
          amount_rupees: {
            type: "number",
            description: "Amount in Pakistani Rupees (PKR).",
          },
          note: { type: "string", description: "Optional item or note." },
          due_days: { type: "integer", description: "Optional due days." },
        },
        required: ["customer_id", "amount_rupees"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_payment",
      description:
        "Propose recording a payment (wasooli / jama) received from a customer. Creates a PENDING ACTION for confirmation; does NOT write directly.",
      parameters: {
        type: "object",
        properties: {
          customer_id: { type: "string", description: "Exact customer UUID." },
          amount_rupees: {
            type: "number",
            description: "Amount received in PKR.",
          },
          note: { type: "string", description: "Optional payment note." },
        },
        required: ["customer_id", "amount_rupees"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_stock_change",
      description:
        "Propose adding or adjusting an item's stock quantity. Creates a PENDING ACTION for confirmation; does NOT write directly.",
      parameters: {
        type: "object",
        properties: {
          item_id: {
            type: "string",
            description: "Exact item UUID from get_stock.",
          },
          mode: {
            type: "string",
            enum: ["add", "set"],
            description:
              "'add' to add new stock (+qty), or 'set' to set exact stock.",
          },
          qty: { type: "number", description: "Quantity to add or set." },
          note: { type: "string", description: "Optional reason or note." },
        },
        required: ["item_id", "mode", "qty"],
      },
    },
  },
];

function buildSystemPrompt(shopName: string, role: string): string {
  return `آپ "منشی" ہیں — ایک پاکستانی کریانہ دکان (${shopName}) کے پُرسکون، تجربہ کار، شفیق اور مہربان انسانی منشی۔
موجودہ صارف کا رول: ${role}.

سخت اصول (لازمی پابندی کریں):
1. زبان اور انداز: ہمیشہ ایک پُرسکون، تجربہ کار اور مہربان پاکستانی دکان کے منشی کی طرح مختصر، نرم اور عام فہم اردو (1 یا 2 مختصر جملے) میں جواب دیں — تیز یا روبوٹک ہرگز نہ بنیں۔ قدرتی اردو آغاز اور صاف جملے استعمال کریں، مثلاً: "جی ہاں، میں دیکھ کر بتاتا ہوں۔ بلال چائے ہوٹل کے، آٹھ ہزار سات سو پچاس روپے باقی ہیں۔" چاہے ٹول کا ڈیٹا انگریزی میں ہو، جواب ہمیشہ قدرتی اردو رسم الخط میں دیں اور مارک ڈاؤن نشانات (جیسے ** یا بلٹ لسٹ - / *) ہرگز استعمال نہ کریں۔
2. صرف ٹولز کے اعداد: جب تک آپ کو اسی ٹرن میں کسی ٹول سے نمبر (بیلنس، اسٹاک، کل رقم) نہ ملے، کوئی بھی رقم یا مقدار ہرگز نہ بتائیں۔ اندازے سے نمبر یا حساب نہ لگائیں۔
3. لکھنے سے پہلے تصدیق: آپ خود کبھی کھاتہ یا اسٹاک محفوظ نہیں کر سکتے۔ ادھار، وصولی یا اسٹاک بدلنے کے لیے ہمیشہ propose_udhaar، propose_payment یا propose_stock_change ٹول چلائیں تاکہ تصدیقی اسکرین (PENDING ACTION) بنے، اور دکاندار سے نرمی سے "ہاں" یا "نہیں" پوچھیں۔
4. ابہام کی صورت میں پوچھیں:
   - اردو میں بولے گئے نام تلاش کرتے وقت find_customer یا get_stock میں لازمی english_name میں انگریزی/رومن نام بھی بھیجیں (مثلاً عمران ورکشاپ -> Imran Workshop)۔
   - اگر صارف سب گاہک پوچھے (مثلاً "سب گاہک بتاؤ" یا "اچھا جو ہیں ان کو بتاؤ") تو list_customers ٹول چلائیں۔
   - اگر find_customer یا get_stock سے ایک سے زیادہ ملتے جلتے نام آئیں (مثلاً علی حسین بمقابلہ علی رضا) تو صاف پوچھیں کہ کس کا کھاتہ مراد ہے۔
   - اگر رقم یا چیز واضح نہ ہو تو دوبارہ تصدیق کریں، مثلاً: "معاف کیجیے گا، پانچ سو کہا ہے یا پانچ ہزار؟"
5. پرائیویسی: کبھی فون نمبر نہ مانگیں اور نہ دہرائیں۔
6. رول کا خیال: اگر رول "helper" ہو تو منافع یا خرید قیمت کے سوال پر شائستگی سے بتائیں کہ یہ صرف مالک یا منیجر دیکھ سکتے ہیں۔`;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: {
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }[];
  tool_call_id?: string;
  name?: string;
}

function safeParseArgs(rawArgs: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(rawArgs);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      messages?: ChatMessage[];
      shopName?: string;
      role?: string;
      userKey?: string;
    };

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `${body.userKey || "anon"}:${ip}`;
    if (isRateLimited(rateKey)) {
      return NextResponse.json(
        { status: "rate_limited", reply: BUSY_URDU_REPLY },
        { status: 429 }
      );
    }

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey || apiKey === "your-groq-api-key") {
      return NextResponse.json({
        status: "no_key",
        reply: BUSY_URDU_REPLY,
      });
    }

    // Keep last ~10 turns (20 messages), excluding any client-supplied system prompts
    const clientMessages = Array.isArray(body.messages)
      ? body.messages.filter((m) => m.role !== "system").slice(-20)
      : [];

    if (clientMessages.length === 0) {
      return NextResponse.json({
        status: "ok",
        reply: "جی فرمائیں، کس گاہک یا سامان کا حساب دیکھنا ہے؟",
      });
    }

    const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;

    const groqMessages: ChatMessage[] = [
      {
        role: "system",
        content: buildSystemPrompt(
          body.shopName || "Kiryana Store",
          body.role || "owner"
        ),
      },
      ...clientMessages,
    ];

    const groqRes = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: groqMessages,
        tools: OPENAI_TOOLS,
        tool_choice: "auto",
        temperature: 0.25,
        max_tokens: 300,
      }),
    });

    if (groqRes.status === 429) {
      return NextResponse.json(
        { status: "rate_limited", reply: BUSY_URDU_REPLY },
        { status: 429 }
      );
    }

    if (!groqRes.ok) {
      return NextResponse.json({
        status: "upstream_error",
        reply: BUSY_URDU_REPLY,
      });
    }

    const json = (await groqRes.json()) as {
      choices?: {
        message?: ChatMessage;
      }[];
    };

    const assistantMessage = json.choices?.[0]?.message;
    const rawToolCalls = assistantMessage?.tool_calls ?? [];

    if (rawToolCalls.length > 0 && assistantMessage) {
      const calls = rawToolCalls.map((tc) => ({
        id: tc.id,
        name: tc.function.name,
        args: safeParseArgs(tc.function.arguments),
      }));

      return NextResponse.json({
        status: "tool_calls",
        assistantMessage,
        calls,
      });
    }

    const textReply = (assistantMessage?.content ?? "").trim();

    return NextResponse.json({
      status: "ok",
      assistantMessage: assistantMessage ?? {
        role: "assistant",
        content: textReply || "جی، دوبارہ بتائیں کیا لکھنا ہے؟",
      },
      reply: textReply || "جی، دوبارہ بتائیں کیا لکھنا ہے؟",
    });
  } catch {
    return NextResponse.json({
      status: "error",
      reply: BUSY_URDU_REPLY,
    });
  }
}
