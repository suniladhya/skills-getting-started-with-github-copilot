document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");

  function createParticipantsSection(activityName, participants) {
    const participantsSection = document.createElement("div");
    participantsSection.className = "participants-section";

    const participantsHeading = document.createElement("h5");
    participantsHeading.textContent = "Participants";
    participantsSection.appendChild(participantsHeading);

    const participantsList = document.createElement("ul");
    participantsList.className = "participants-list";

    if (participants.length > 0) {
      participants.forEach((participant) => {
        const participantItem = document.createElement("li");
        participantItem.className = "participant-row";

        const participantName = document.createElement("span");
        participantName.className = "participant-name";
        participantName.textContent = participant;
        participantItem.appendChild(participantName);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "participant-remove-button";
        removeButton.setAttribute("aria-label", `Remove ${participant}`);
        removeButton.title = `Remove ${participant}`;
        removeButton.innerHTML = `
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v7m6-7v7" />
          </svg>
        `;
        removeButton.addEventListener("click", async () => {
          removeButton.disabled = true;
          try {
            const response = await fetch(
              `/activities/${encodeURIComponent(activityName)}/signup?email=${encodeURIComponent(participant)}`,
              { method: "DELETE" }
            );
            const result = await response.json();

            if (!response.ok) {
              throw new Error(result.detail || "Unable to remove participant");
            }

            messageDiv.textContent = result.message;
            messageDiv.className = "success";
            messageDiv.classList.remove("hidden");
            await fetchActivities();
          } catch (error) {
            messageDiv.textContent = error.message || "Failed to remove participant. Please try again.";
            messageDiv.className = "error";
            messageDiv.classList.remove("hidden");
            removeButton.disabled = false;
            console.error("Error removing participant:", error);
          }
        });
        participantItem.appendChild(removeButton);
        participantsList.appendChild(participantItem);
      });
    } else {
      const emptyItem = document.createElement("li");
      emptyItem.className = "no-participants";
      emptyItem.textContent = "No participants yet";
      participantsList.appendChild(emptyItem);
    }

    participantsSection.appendChild(participantsList);
    return participantsSection;
  }

  function updateActivityCard(activityName, activity) {
    const activityCard = Array.from(activitiesList.querySelectorAll(".activity-card"))
      .find((card) => card.dataset.activityName === activityName);
    if (!activityCard) {
      return false;
    }

    activityCard.querySelector(".participants-section").replaceWith(
      createParticipantsSection(activityName, activity.participants)
    );

    const availability = activityCard.querySelector(".activity-availability");
    const spotsLeft = activity.max_participants - activity.participants.length;
    const label = document.createElement("strong");
    label.textContent = "Availability: ";
    availability.replaceChildren(label, document.createTextNode(`${spotsLeft} spots left`));
    return true;
  }

  // Function to fetch activities from API
  async function fetchActivities(preserveExistingOnError = false) {
    try {
      const response = await fetch("/activities", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to load activities: ${response.status}`);
      }
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";
      activitySelect.replaceChildren(activitySelect.options[0]);

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        activityCard.dataset.activityName = name;

        const spotsLeft = details.max_participants - details.participants.length;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p class="activity-availability"><strong>Availability:</strong> ${spotsLeft} spots left</p>
        `;

        activityCard.appendChild(
          createParticipantsSection(name, details.participants)
        );
        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
      return true;
    } catch (error) {
      if (!preserveExistingOnError || !activitiesList.querySelector(".activity-card")) {
        activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      }
      console.error("Error fetching activities:", error);
      return false;
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        signupForm.reset();
        const cardUpdated = updateActivityCard(activity, result.activity);
        if (!(await fetchActivities(true))) {
          const syncMessage = cardUpdated
            ? "The activity card was updated, but could not be synchronized."
            : "The activity card could not be updated or synchronized.";
          messageDiv.textContent = `${result.message}. ${syncMessage}`;
          messageDiv.className = "info";
        }
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
