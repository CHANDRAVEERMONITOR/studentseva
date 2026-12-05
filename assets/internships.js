async function enrollInternship(internshipId) {
  // 1. Check karein user login hai ya nahi
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    alert("Enroll karne ke liye pehle login karein!");
    window.location.href = "login.html";
    return;
  }

  // Optional: Cyber cafe referral code agar URL ya input me ho
  const referralCode = document.getElementById("referral-input")?.value.trim() || null;

  try {
    // 2. Backend se Razorpay Order create karwayein
    const { data: orderData, error } = await supabase.functions.invoke("create-razorpay-order", {
      body: { internship_id: internshipId, referral_code: referralCode }
    });

    if (error || orderData.error) {
      alert(orderData?.error || error.message);
      return;
    }

    // 3. Razorpay Checkout Popup Kholein
    const options = {
      key: orderData.key_id,
      amount: orderData.amount,
      currency: "INR",
      name: "StudentSeva.in",
      description: orderData.internship_title,
      order_id: orderData.order_id,
      prefill: {
        name: orderData.student.name,
        email: orderData.student.email,
        contact: orderData.student.phone
      },
      theme: { color: "#0f2a43" },
      handler: async function (response) {
        // 4. Payment hone par Backend se Signature Verify karwayein
        const { data: verifyData, error: verifyErr } = await supabase.functions.invoke("verify-razorpay-payment", {
          body: {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          }
        });

        if (verifyErr || verifyData.error) {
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
    alert("Kuch technical samasya aayi, dobara koshish karein.");
  }
}
