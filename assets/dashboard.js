(() => {
  const sb = window.sb;
  const box = document.getElementById('profile-card');
  const list = document.getElementById('my-internships');
  if (!sb || !box || !list) return;

  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.textContent = text;
    return n;
  };

  const row = (k, v) => {
    const p = document.createElement('p');
    const b = document.createElement('strong');
    b.textContent = k + ': ';
    p.append(b, document.createTextNode(v == null || v === '' ? '-' : v));
    return p;
  };

  const fmt = d => {
    if (!d) return '-';
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00+05:30` : d;
    return new Date(safeDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Kolkata'
    });
  };

  const PAY = {
    pending: 'Bhugtan baaki',
    paid: 'Bhugtan ho gaya',
    failed: 'Bhugtan fail hua',
    refunded: 'Refund ho gaya'
  };

  const WORK = {
    applied: 'Dakhila hua',
    in_progress: 'Kaam chal raha hai',
    submitted: 'Kaam jama hua',
    approved: 'Kaam manzoor',
    rejected: 'Kaam asweekar'
  };

  async function payNow(internshipId, refInputId) {
    const referralCode = document.getElementById(refInputId)?.value.trim() || null;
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
            location.reload();
          }
        }
      };

      const rzp = new Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      alert("Payment shuru karne me samasya aayi.");
    }
  }

  sb.auth.getSession().then(async ({ data }) => {
    if (!data.session) {
      location.href = 'login.html';
      return;
    }

    const uid = data.session.user.id;

    const [s, c, allInt] = await Promise.all([
      sb.from('students').select('*').eq('user_id', uid).maybeSingle(),
      sb.from('certificates')
        .select('id,internship_id,payment_status,work_status,start_date,end_date,created_at,internships(title,domain,duration_weeks)')
        .order('created_at', { ascending: false }),
      sb.from('internships').select('*').order('created_at', { ascending: false })
    ]);

    // ---- Profile ----
    const isProfileComplete = Boolean(s.data && s.data.full_name && s.data.phone);
    if (s.error) {
      box.replaceChildren(el('p', 'Profile abhi load nahi ho payi. Page dobara kholein.'));
    } else if (!s.data) {
      box.replaceChildren(el('p', 'Aapki profile abhi nahi bhari gayi hai. Neeche ka button dabakar bharein.'));
    } else {
      const p = s.data;
      const w = document.getElementById('welcome');
      if (w) w.textContent = 'Namaste, ' + (p.full_name || 'Student');

      const courseText = [
        p.course_branch,
        p.major ? `(${p.major})` : '',
        p.semester ? `Semester ${p.semester}` : ''
      ].filter(Boolean).join(' ') || '-';

      const addressText = [p.address, p.district, p.state].filter(Boolean).join(', ') || '-';

      box.replaceChildren(
        row('Course', courseText),
        row('College', p.college_name),
        row('University', p.university_name),
        row('Session', p.session),
        row('Roll No', p.roll_no),
        row('Registration No', p.reg_no),
        row('Phone', p.phone),
        row('Email', p.email || data.session.user.email),
        row('Janm tithi', fmt(p.dob)),
        row('Pata', addressText)
      );
    }

    // ---- Meri internships + Available Courses ----
    const certs = Array.isArray(c.data) ? c.data : [];
    const paidIds = new Set(certs.filter(r => r.payment_status === 'paid').map(r => r.internship_id));
    const cards = [];

    certs.forEach(r => {
      const card = document.createElement('article');
      card.className = 'card';
      const i = r.internships || {};
      card.append(
        el('h3', i.title || 'Internship'),
        row('Vishay', i.domain),
        row('Avadhi', `${fmt(r.start_date)} se ${fmt(r.end_date)}`),
        row('Bhugtan', PAY[r.payment_status] || r.payment_status),
        row('Kaam', WORK[r.work_status] || r.work_status)
      );

      // Agar payment pending hai to Pay Now button dikhayein
      if (r.payment_status !== 'paid') {
        const btn = el('button', 'Bhugtan Poora Karein (Pay Now)', 'btn');
        btn.type = 'button';
        btn.style.marginTop = '0.6rem';
        btn.onclick = () => payNow(r.internship_id, '');
        card.append(btn);
      }
      cards.push(card);
    });

    // Agar profile complete hai to bache hue courses me direct Enroll option dikhayein
    if (isProfileComplete && Array.isArray(allInt.data)) {
      const available = allInt.data.filter(item => !paidIds.has(item.id) && !certs.some(x => x.internship_id === item.id));
      if (available.length) {
        const heading = el('h3', 'Naye Uplabdh Internship Batch (Enroll Karein)');
        heading.style.marginTop = '1.5rem';
        cards.push(heading);

        available.forEach(item => {
          const card = document.createElement('article');
          card.className = 'card';
          const feeVal = item.fee ?? item.fees ?? item.amount ?? 299;
          const refId = `dash-ref-${item.id}`;

          const refInput = document.createElement('input');
          refInput.type = 'text';
          refInput.id = refId;
          refInput.placeholder = 'Referral Code (Optional)';
          refInput.style.cssText = 'width:100%;padding:0.5rem;margin:0.6rem 0;border:1px solid #ccc;border-radius:6px;';

          const btn = el('button', `Enroll & Pay ₹${feeVal}`, 'btn');
          btn.type = 'button';
          btn.onclick = () => payNow(item.id, refId);

          card.append(
            el('h3', item.title || 'Internship'),
            row('Vishay', item.domain),
            row('Avadhi', item.duration_weeks ? `${item.duration_weeks} Hafte` : '-'),
            row('Fees', `₹${feeVal}`),
            refInput,
            btn
          );
          cards.push(card);
        });
      }
    }

    if (!cards.length) {
      const p = el('p', 'Aapne abhi koi internship nahi li hai. ');
      const a = document.createElement('a');
      a.href = 'internships.html';
      a.textContent = 'Internships dekhein';
      p.append(a);
      list.replaceChildren(p);
    } else {
      list.replaceChildren(...cards);
    }
  });
})();
