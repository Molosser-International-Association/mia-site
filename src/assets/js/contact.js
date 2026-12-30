// Pre-fill the contact form from links like /contact/?event=2027-03-20
// (used by the "Request a spot" buttons on the Confirmation page).
const eventDate = new URLSearchParams(window.location.search).get("event");
if (eventDate) {
  const options = [...document.querySelectorAll("#event option")];
  const match = options.find((option) => option.dataset.date === eventDate);
  if (match) {
    match.selected = true;
    document.getElementById("topic").value = "Confirmation events";
  }
}
