// Sign in / create account: posts to the auth API and lands on the board.
(function () {
  "use strict";

  var form = document.getElementById("form");
  if (!form) return;
  var msg = document.getElementById("msg");
  var submit = form.querySelector("button[type=submit]");

  var next = new URLSearchParams(location.search).get("next") || "/play.html";
  if (next.charAt(0) !== "/" || next.charAt(1) === "/") next = "/play.html";

  fetch("/api/auth/me").then(function (res) {
    if (res.ok) location.replace(next);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    msg.textContent = "";
    var body = {};
    new FormData(form).forEach(function (value, key) { body[key] = value; });
    submit.disabled = true;
    fetch(form.getAttribute("action"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, data: data };
      });
    }).then(function (result) {
      if (!result.ok) {
        msg.textContent = result.data.error || "Something went wrong. Try again.";
        submit.disabled = false;
        return;
      }
      location.assign(next);
    }).catch(function () {
      msg.textContent = "Network error. Try again.";
      submit.disabled = false;
    });
  });
})();
