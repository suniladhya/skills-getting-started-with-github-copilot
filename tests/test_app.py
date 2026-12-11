import pytest
from fastapi.testclient import TestClient

from src.app import activities, app

TEST_ACTIVITY = "Test Activity"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def activity(monkeypatch):
    details = {
        "description": "A test activity",
        "schedule": "Mondays",
        "max_participants": 5,
        "participants": [],
    }
    monkeypatch.setitem(activities, TEST_ACTIVITY, details)
    return TEST_ACTIVITY, details


def test_root_redirects_to_static_index(client):
    # Arrange
    expected_location = "/static/index.html"

    # Act
    response = client.get("/", follow_redirects=False)

    # Assert
    assert response.status_code == 307
    assert response.headers["location"] == expected_location


def test_get_activities_includes_activity_details(client, activity):
    # Arrange
    activity_name, expected_details = activity

    # Act
    response = client.get("/activities")

    # Assert
    assert response.status_code == 200
    assert response.json()[activity_name] == expected_details


def test_signup_adds_participant(client, activity):
    # Arrange
    activity_name, details = activity
    email = "student@example.com"

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )

    # Assert
    assert response.status_code == 200
    assert response.json() == {
        "message": f"Signed up {email} for {activity_name}",
        "activity": details,
    }
    assert details["participants"] == [email]
    assert client.get("/activities").json()[activity_name] == details


def test_signup_returns_not_found_for_unknown_activity(client):
    # Arrange
    activity_name = "Unknown Activity"

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup",
        params={"email": "student@example.com"},
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Activity not found"


def test_signup_rejects_duplicate_participant(client, activity):
    # Arrange
    activity_name, details = activity
    email = "student@example.com"
    details["participants"].append(email)

    # Act
    response = client.post(
        f"/activities/{activity_name}/signup", params={"email": email}
    )

    # Assert
    assert response.status_code == 400
    assert response.json()["detail"] == "Student is already signed up for this activity"
    assert details["participants"] == [email]


def test_unregister_removes_participant(client, activity):
    # Arrange
    activity_name, details = activity
    email = "student@example.com"
    details["participants"].extend([email, "other@example.com", email])

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup", params={"email": email}
    )

    # Assert
    assert response.status_code == 200
    assert response.json() == {"message": f"Removed {email} from {activity_name}"}
    assert details["participants"] == ["other@example.com"]


def test_unregister_returns_not_found_for_unknown_activity(client):
    # Arrange
    activity_name = "Unknown Activity"

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup",
        params={"email": "student@example.com"},
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Activity not found"


def test_unregister_returns_not_found_for_unregistered_participant(client, activity):
    # Arrange
    activity_name, _ = activity
    email = "student@example.com"

    # Act
    response = client.delete(
        f"/activities/{activity_name}/signup", params={"email": email}
    )

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Student is not signed up for this activity"
