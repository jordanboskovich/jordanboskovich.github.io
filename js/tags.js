// Fanned tag stacks in the Work section.
//
// Each .stack holds several .tag links for one group. The front tag
// (data-pos="0") opens the group page. Clicking a peeking back tag brings
// it to the front without navigating; the "1/2 ↻" button does the same
// for keyboard and screen-reader users (back tags are out of the tab order
// and hidden from assistive tech, so there is one link per stack).
// Without JavaScript every tag is a plain link to the same page.

(function () {
  "use strict";

  var status = document.getElementById("stack-status");

  document.querySelectorAll(".slot-stack").forEach(function (slot) {
    var stack = slot.querySelector(".stack");
    var button = slot.querySelector(".stack-turn");
    var count = button.querySelector(".stack-count");
    var tags = Array.prototype.slice.call(stack.querySelectorAll(".tag"));
    var order = tags.map(function (_, i) { return i; });
    var group = stack.getAttribute("data-label");

    function name(i) { return tags[i].getAttribute("data-item"); }

    function render(arrived) {
      order.forEach(function (tagIndex, pos) {
        var tag = tags[tagIndex];
        tag.setAttribute("data-pos", String(pos));
        if (pos === 0) {
          tag.removeAttribute("tabindex");
          tag.removeAttribute("aria-hidden");
          tag.removeAttribute("title");
        } else {
          tag.setAttribute("tabindex", "-1");
          tag.setAttribute("aria-hidden", "true");
          tag.setAttribute("title", "Bring to front: " + name(tagIndex));
        }
      });
      var front = order[0];
      count.textContent = (front + 1) + "/" + tags.length;
      button.setAttribute("aria-label",
        group + ": showing " + name(front) + ", " + (front + 1) + " of " + tags.length +
        ". Show next: " + name(order[1]));

      if (arrived) {
        var tag = tags[front];
        tag.classList.remove("is-arriving");
        void tag.offsetWidth; // restart the settle animation
        tag.classList.add("is-arriving");
        if (status) status.textContent = group + ": " + name(front) + " in front.";
      }
    }

    function bringToFront(tagIndex) {
      order = [tagIndex].concat(order.filter(function (i) { return i !== tagIndex; }));
      render(true);
    }

    stack.addEventListener("click", function (event) {
      var tag = event.target.closest(".tag");
      if (!tag || tag.getAttribute("data-pos") === "0") return; // front tag navigates
      event.preventDefault();
      bringToFront(tags.indexOf(tag));
    });

    stack.addEventListener("animationend", function (event) {
      event.target.classList.remove("is-arriving");
    });

    // ↻ : the front tag goes to the back, the next one comes forward
    button.addEventListener("click", function () {
      order.push(order.shift());
      render(true);
    });

    button.hidden = false;
    render(false);
  });
})();
