"""Contract checks against the real saved checkpoint; no synthetic model results."""

import math

from fastapi.testclient import TestClient
import pytest

from .api import app
from . import ranker as ranker_module
from .thermal import ThermalLimitError


@pytest.fixture(scope='module')
def client():
    with TestClient(app) as test_client:
        yield test_client


def payload():
    return {
        'query': 'wireless computer mouse', 'top_k': 2,
        'candidates': [
            {'id': 'mouse', 'title': 'Wireless computer mouse', 'description': 'Bluetooth mouse with a USB receiver.'},
            {'id': 'socks', 'title': 'Cotton socks', 'description': 'Warm socks for winter.'},
            {'id': 'pad', 'title': 'Mouse pad', 'description': 'Desk pad for a computer mouse.'},
        ],
    }


def test_real_ranking_contract(client):
    response = client.post('/rank', json=payload())
    assert response.status_code == 200
    results = response.json()['results']
    assert len(results) == 2
    assert len({row['id'] for row in results}) == 2
    assert all(row['id'] in {'mouse', 'socks', 'pad'} for row in results)
    assert all(math.isfinite(row['score']) for row in results)
    assert results[0]['score'] >= results[1]['score']
    assert results[0]['id'] == 'mouse'


def test_health_and_empty_candidates(client):
    assert client.get('/health').json()['model_loaded'] is True
    body = payload()
    body['candidates'] = []
    assert client.post('/rank', json=body).json() == {'results': []}


def test_duplicate_and_invalid_requests(client):
    body = payload()
    body['candidates'].append(body['candidates'][0])
    assert client.post('/rank', json=body).status_code == 422
    body = payload()
    body['query'] = '   '
    assert client.post('/rank', json=body).status_code == 422
    body = payload()
    body['top_k'] = 0
    assert client.post('/rank', json=body).status_code == 422


def test_browser_preflight(client):
    response = client.options('/rank', headers={
        'Origin': 'http://127.0.0.1:5173',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
    })
    assert response.status_code == 200
    assert response.headers['access-control-allow-origin'] == 'http://127.0.0.1:5173'


def test_heat_stops_inference(client, monkeypatch):
    def hot():
        raise ThermalLimitError('Ranking paused while the laptop cools down.')
    monkeypatch.setattr(ranker_module, 'check_laptop_heat', hot)
    assert client.post('/rank', json=payload()).status_code == 503

