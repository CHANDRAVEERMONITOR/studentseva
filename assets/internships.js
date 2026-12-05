window.enrollInternship = async function(internshipId, refInputId) {
  const sb = window.sb;
  if (!sb) {
    alert("System load ho raha hai, 2 second baad dobara click karein.");
    return;
  }

  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    alert("Enroll karne ke liye pehle login karein!");
    window.location.href = "login.html";
    return;
  }

  const referralCode = refInputId ? (document.getElementById(refInputId)?.value.trim() || null) : null;

  try {
    const { data: orderData, error } = await sb.functions.invoke("create-razorpay-order", {
      body: { internship_id: internshipId, referral_code: referralCode }
    });

    if (error || orderData?.error) {
      alert(orderData?.error || error.message);
      return;
    }

    const options = {
      key: orderData.key_id,
      amount: orderData.amount,
      currency: "INR",
      name: "StudentSeva.in",
      description: orderData.internship_title,
      order_id: orderData.order_id,
      prefill: {
        name: orderData.student?.name || "",
        email: orderData.student?.email || "",
        contact: orderData.student?.phone || ""
      },
      theme: { color: "#0f2a43" },
      handler: async function (response) {
        const { data: verifyData, error: verifyErr } = await sb.functions.invoke("verify-razorpay-payment", {
          body: {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          }
        });

        if (verifyErr || verifyData?.error) {
          alert("Payment verification failed: " + (verifyData?.error || verifyErr.message));
        } else {
          alert("Badhai ho! Aapka enrollment successful ho gaya hai.");
          window.location.href = "dashboard.html";
        }
      }
    };

    const rzp = new Razorpay(options);
    rzp.open();
  } catch (err) {
    console.error(err);
    alert("Technical error: " + err.message);
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const list = document.getElementById("list");
  if (!list) return;

  let attempts = 0;
  const timer = setInterval(() => {
    attempts++;
    if (window.sb) {
      clearInterval(timer);
      loadInternships(window.sb, list);
    } else if (attempts > 30) {
      clearInterval(timer);
      list.textContent = "Error: Supabase client (window.sb) initialize nahi hua. config.js check karein.";
    }
  }, 100);
});

async function loadInternships(sb, list) {
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.textContent = text;
    return n;
  };

  const row = (k, v) => {
    const p = document.createElement("p");
    const b = document.createElement("strong");
    b.textContent = k + ": ";
    p.append(b, document.createTextNode(v == null || v === "" ? "-" : v));
    return p;
  };

  try {
    const { data: internships, error } = await sb
      .from("internships")
      .select("*");

    if (error) {
      list.replaceChildren(el("p", "Database Error: " + error.message));
      return;
    }

    if (!internships || !internships.length) {
      list.replaceChildren(el("p", "Abhi koi internship batch uplabdh nahi hai."));
      return;
    }

    let enrolledIds = new Set();
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      const { data: myCerts } = await sb
        .from("certificates")
        .select("internship_id, payment_status");
      if (myCerts) {
        myCerts.forEach(c => {
          if (c.payment_status === "paid") enrolledIds.add(c.internship_id);
        });
      }
    }

    list.replaceChildren(...internships.map(item => {
      const card = document.createElement("article");
      card.className = "card";

      const feeVal = item.fee ?? item.fees ?? item.amount ?? 299;
      const refId = `ref-${item.id}`;

      card.append(
        el("h3", item.title || "Internship"),
        row("Vishay", item.domain),
        row("Avadhi", item.duration_weeks ? `${item.duration_weeks} Hafte` : "-"),
        row("Fees", `₹${feeVal}`)
      );

      if (enrolledIds.has(item.id)) {
        const badge = el("p", "✓ Aap is batch me enrolled hain");
        badge.style.color = "green";
        badge.style.fontWeight = "bold";
        card.append(badge);
      } else {
        const refInput = document.createElement("input");
        refInput.type = "text";
        refInput.id = refId;
        refInput.placeholder = "Referral Code (Optional)";
        refInput.style.cssText = "width:100%;padding:0.5rem;margin:0.6rem 0;border:1px solid #ccc;border-radius:6px;";

        const btn = el("button", `Enroll & Pay ₹${feeVal}`, "btn");
        btn.type = "button";
        btn.style.width = "100%";
        btn.onclick = () => window.enrollInternship(item.id, refId);

        card.append(refInput, btn);
      }

      return card;
    }));
  } catch (e) {
    list.replaceChildren(el("p", "Script Error: " + e.message));
  }
}
