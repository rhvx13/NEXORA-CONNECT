// NEXORA CONNECT — navigation, hash routing, page refresh, and guide links.
(function () {
  "use strict";

  // Clean up the stray literal "\n" text that sat between </head> and <body>.
  Array.prototype.slice.call(document.body.childNodes).forEach(function (node) {
    if (node.nodeType === 3 && node.nodeValue.trim() === "\\n") node.parentNode.removeChild(node);
  });

  function currentPage() {
    var active = document.querySelector(".nav-link.active");
    return active ? active.getAttribute("data-page") : "overview";
  }

  function allowedPage(page) {
    if (page === "guide") return true;
    return Array.prototype.some.call(document.querySelectorAll(".nav-link"), function (link) {
      return link.getAttribute("data-page") === page;
    });
  }

  function routeFromHash() {
    var route = window.location.hash.replace(/^#/, "");
    return allowedPage(route) ? route : "overview";
  }

  // Wrap showPage to keep the URL hash in sync and support Back/Forward.
  var baseShowPage = window.showPage;
  if (typeof baseShowPage === "function") {
    window.showPage = function (page, fromHistory) {
      baseShowPage.call(this, page, fromHistory);
      var addButton = document.getElementById("genericAddBtn");
      if (addButton && page === "guide") addButton.classList.add("hidden");
      if (page === "guide") {
        var host = document.getElementById("genericContent");
        if (host) {
          Array.prototype.forEach.call(host.querySelectorAll("a[href^='docs/']"), function (link) {
            var relative = link.getAttribute("href");
            link.href = "https://github.com/rhvx13/NEXORA-CONNECT/blob/main/" + relative;
            link.target = "_blank";
            link.rel = "noopener";
          });
        }
      }
      if (!fromHistory && window.location.hash !== "#" + page) {
        try { history.pushState(null, "", "#" + page); } catch (error) { /* Some embedded browsers block pushState; routing still works. */ }
      }
    };
  }

  // After workspace data loads, refresh the page the user is looking at.
  var baseLoad = window.nxLoad;
  if (typeof baseLoad === "function") {
    window.nxLoad = async function () {
      var result = await baseLoad.apply(this, arguments);
      try {
        var signedIn = !document.getElementById("nxSignOut").classList.contains("hidden");
        var page = currentPage();
        if (signedIn && page && page !== "overview") {
          if (["guide", "connections", "notifications", "plans", "launch"].indexOf(page) !== -1) {
            if (typeof window.renderBusinessPage === "function") window.renderBusinessPage(page);
          } else if (typeof window.nxRenderDataPage === "function") {
            await window.nxRenderDataPage(page);
          }
        }
      } catch (error) {
        nxDevError("Could not refresh the open workspace page.", error);
        nxShow(nxFriendlyError(error, "Could not refresh the open page. Please try again."));
      }
      return result;
    };
  }

  window.addEventListener("popstate", function () {
    if (typeof window.showPage === "function") window.showPage(routeFromHash(), true);
  });
  window.addEventListener("hashchange", function () {
    if (typeof window.showPage === "function") window.showPage(routeFromHash(), true);
  });
})();
