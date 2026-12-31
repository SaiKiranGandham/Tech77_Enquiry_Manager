/**
 * Atelier Kāya — Public Enquiry Form
 * Handles interactive service selection, client-side validation,
 * live character count, and submission to POST /api/enquiries.
 */
(() => {
  "use strict";

  const form = document.getElementById("enquiryForm");
  if (!form) return;

  const submitBtn = document.getElementById("submitBtn");
  const alertBox = document.getElementById("formAlert");
  const charCount = document.getElementById("charCount");
  const messageInput = document.getElementById("message");
  const serviceSelect = document.getElementById("service");
  const serviceCards = document.querySelectorAll(".service-card");

  const EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
  const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

  function setAlert(type, title, bodyText) {
    alertBox.textContent = "";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const span = document.createElement("span");
    span.textContent = bodyText;
    alertBox.append(strong, span);
    alertBox.className = `form-alert is-visible form-alert-${type}`;
  }

  function clearAlert() {
    alertBox.className = "form-alert";
    alertBox.textContent = "";
  }

  function setFieldError(fieldName, message) {
    const wrapper = form.querySelector(`[data-field="${fieldName}"]`);
    const errEl = document.getElementById(`error-${fieldName}`);
    if (!wrapper || !errEl) return;

    if (message) {
      wrapper.classList.add("has-error");
      errEl.textContent = message;
    } else {
      wrapper.classList.remove("has-error");
      errEl.textContent = "";
    }
  }

  function clearAllErrors() {
    ["name", "phone", "email", "service", "message"].forEach((f) =>
      setFieldError(f, "")
    );
  }

  function validateField(fieldName, value) {
    const v = String(value || "").trim();

    switch (fieldName) {
      case "name":
        if (!v) return "Please enter your full name.";
        if (v.length < 2) return "Name must be at least 2 characters.";
        if (v.length > 100) return "Name cannot exceed 100 characters.";
        return "";

      case "phone": {
        if (!v) return "Please enter your phone number.";
        const digits = v.replace(/\D/g, "");
        if (!PHONE_REGEX.test(v) || digits.length < 7 || digits.length > 15) {
          return "Please enter a valid phone number (7–15 digits).";
        }
        return "";
      }

      case "email":
        if (!v) return "Please enter your email address.";
        if (v.length > 150 || !EMAIL_REGEX.test(v)) {
          return "Please enter a valid email address.";
        }
        return "";

      case "service":
        if (!v) return "Please select a service.";
        return "";

      case "message":
        if (!v) return "Please tell us a little about your space or project.";
        if (v.length < 10) return "Message should be at least 10 characters long.";
        if (v.length > 2000) return "Message cannot exceed 2,000 characters.";
        return "";

      default:
        return "";
    }
  }

  function getPayload() {
    return {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      email: form.elements.email.value.trim(),
      service: form.elements.service.value.trim(),
      message: form.elements.message.value.trim(),
    };
  }

  // Highlight matching service card when user picks from card or select
  function syncServiceCards(selectedValue) {
    serviceCards.forEach((card) => {
      card.classList.toggle(
        "is-selected",
        card.dataset.service === selectedValue
      );
    });
  }

  serviceCards.forEach((card) => {
    card.addEventListener("click", () => {
      const svc = card.dataset.service;
      serviceSelect.value = svc;
      syncServiceCards(svc);
      setFieldError("service", "");
      form.elements.name.focus({ preventScroll: true });
      document.getElementById("enquire").scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  serviceSelect.addEventListener("change", () => {
    syncServiceCards(serviceSelect.value);
    setFieldError("service", validateField("service", serviceSelect.value));
  });

  // Live character count for message
  if (messageInput && charCount) {
    const updateCount = () => {
      charCount.textContent = `${messageInput.value.length} / 2000`;
    };
    messageInput.addEventListener("input", updateCount);
    updateCount();
  }

  // Validate individual fields on blur & clear error while typing
  ["name", "phone", "email", "message"].forEach((fieldName) => {
    const input = form.elements[fieldName];
    input.addEventListener("blur", () => {
      setFieldError(fieldName, validateField(fieldName, input.value));
    });
    input.addEventListener("input", () => {
      const wrapper = form.querySelector(`[data-field="${fieldName}"]`);
      if (wrapper && wrapper.classList.contains("has-error")) {
        setFieldError(fieldName, validateField(fieldName, input.value));
      }
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert();
    clearAllErrors();

    const payload = getPayload();
    let firstInvalidField = null;

    ["name", "phone", "email", "service", "message"].forEach((fieldName) => {
      const error = validateField(fieldName, payload[fieldName]);
      if (error) {
        setFieldError(fieldName, error);
        if (!firstInvalidField) firstInvalidField = form.elements[fieldName];
      }
    });

    if (firstInvalidField) {
      setAlert(
        "error",
        "Please check the form.",
        "Some required details are missing or need correction."
      );
      firstInvalidField.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.field_errors && typeof data.field_errors === "object") {
          Object.entries(data.field_errors).forEach(([field, msg]) => {
            setFieldError(field, String(msg));
          });
        }
        setAlert(
          "error",
          "Could not submit enquiry.",
          data.error || "Please review your details and try again."
        );
        return;
      }

      const refId = data.enquiry && data.enquiry.id ? `#${data.enquiry.id}` : "";
      setAlert(
        "success",
        `Enquiry received${refId ? ` (Ref ${refId})` : ""}.`,
        "Thank you for reaching out to Atelier Kāya. We will follow up within one business day."
      );
      form.reset();
      syncServiceCards("");
      if (charCount) charCount.textContent = "0 / 2000";
    } catch (_err) {
      setAlert(
        "error",
        "Connection problem.",
        "We could not reach the server. Please check your connection and try again."
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Enquiry";
    }
  });
})();
