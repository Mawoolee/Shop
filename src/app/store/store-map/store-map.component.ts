// src/app/store/store-map/store-map.component.ts

import { Component, OnInit, AfterViewInit, OnChanges, Input, Output, EventEmitter, ViewChild, ElementRef, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import * as L from 'leaflet';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBarModule } from '@angular/material/snack-bar';

// Local Store interface to satisfy type checking when the shared model
// is not available/imported in this file.
interface Store {
  id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  province?: string;
  [key: string]: any;
}

@Component({
  selector: 'app-store-map',
  standalone: true,  // ✅ Make it standalone
  imports: [         // ✅ Add required imports
    CommonModule,
    FormsModule,
    MatIconModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatCardModule,
    MatSnackBarModule
  ],
  templateUrl: './store-map.component.html',
  styleUrls: ['./store-map.component.css']
})
export class StoreMapComponent implements OnInit {
  @Input() store: Store | null = null;
  @Input() latitude: number = 14.5995;
  @Input() longitude: number = 120.9842;
  @Input() zoom: number = 15;
  @Input() readOnly: boolean = false;
  @Input() height: string = '300px';

  @Output() locationChange = new EventEmitter<{ lat: number; lng: number }>();

  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef;

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private mapInitialized: boolean = false;

  // ✅ Add sanitizer
  constructor(private sanitizer: DomSanitizer) { 
    console.log('🗺️ Store map component constructor');
  }

  ngOnInit(): void {
    console.log('🗺️ Map component initializing with coordinates:', {
      lat: this.latitude,
      lng: this.longitude
    });
  }

  ngAfterViewInit(): void {
    console.log('🗺️ Map view initialized');
    setTimeout(() => {
      this.initializeMap();
    }, 300);
  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('🗺️ Map component changes:', changes);
    if (this.mapInitialized) {
      if (changes['latitude'] || changes['longitude']) {
        this.updateMarker();
      }
      if (changes['store'] && this.store) {
        this.updateStoreLocation();
      }
    }
  }

  private initializeMap(): void {
    if (this.mapInitialized) {
      console.log('🗺️ Map already initialized');
      return;
    }

    if (!this.mapContainer) {
      console.error('❌ Map container not found');
      return;
    }

    const element = this.mapContainer.nativeElement;
    if (!element) {
      console.error('❌ Map element is null');
      return;
    }

    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      console.warn('⚠️ Map container has zero size, retrying...');
      setTimeout(() => {
        this.initializeMap();
      }, 300);
      return;
    }

    let lat = this.latitude || 14.5995;
    let lng = this.longitude || 120.9842;

    if (this.store && this.store.latitude && this.store.longitude) {
      lat = this.store.latitude;
      lng = this.store.longitude;
    }

    console.log('🗺️ Creating map with coordinates:', { lat, lng });

    try {
      // ✅ Initialize map
      this.map = L.map(element, {
        center: [lat, lng],
        zoom: this.zoom,
        zoomControl: true,
        attributionControl: true
      });

      // ✅ Add tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(this.map);

      // ✅ Create custom icon
      const icon = L.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      });

      // ✅ Add marker
      this.marker = L.marker([lat, lng], {
        icon: icon,
        draggable: !this.readOnly
      }).addTo(this.map);

      // ✅ Add popup
      const popupContent = this.store 
        ? `<strong>${this.store['name']}</strong><br>${this.store['address'] || ''}<br>${this.store['city'] || ''}, ${this.store['province'] || ''}`
        : 'Store Location';
      
      this.marker.bindPopup(popupContent);

      // ✅ Handle drag events
      if (!this.readOnly) {
        this.marker.on('dragend', (event) => {
          const position = this.marker?.getLatLng();
          if (position) {
            console.log('📍 Marker dragged to:', position);
            this.updateCoordinates(position.lat, position.lng);
          }
        });

        this.map.on('click', (event) => {
          if (this.readOnly) return;
          const latlng = event.latlng;
          console.log('📍 Map clicked at:', latlng);
          this.updateMarkerPosition(latlng.lat, latlng.lng);
          this.updateCoordinates(latlng.lat, latlng.lng);
        });
      }

      // ✅ Add scale control
      L.control.scale({
        position: 'bottomleft',
        metric: true,
        imperial: false
      }).addTo(this.map);

      this.mapInitialized = true;
      console.log('✅ Map initialized successfully');

      setTimeout(() => {
        if (this.map) {
          this.map.invalidateSize();
          console.log('🗺️ Map resized');
        }
      }, 500);

    } catch (error) {
      console.error('❌ Error initializing map:', error);
    }
  }

  private updateMarker(): void {
    if (!this.map || !this.marker) {
      console.warn('⚠️ Map or marker not initialized');
      return;
    }
    
    let lat = this.latitude || 14.5995;
    let lng = this.longitude || 120.9842;
    
    console.log('📍 Updating marker position:', { lat, lng });
    this.marker.setLatLng([lat, lng]);
    this.map.setView([lat, lng], this.map.getZoom());
  }

  private updateMarkerPosition(lat: number, lng: number): void {
    if (!this.marker) return;
    this.marker.setLatLng([lat, lng]);
    if (this.map) {
      this.map.setView([lat, lng], this.map.getZoom());
    }
  }

  private updateStoreLocation(): void {
    if (!this.store || !this.map || !this.marker) return;
    
    const lat = this.store.latitude || 14.5995;
    const lng = this.store.longitude || 120.9842;
    
    this.marker.setLatLng([lat, lng]);
    this.map.setView([lat, lng], this.zoom);
    
    const popupContent = `<strong>${this.store.name}</strong><br>${this.store.address || ''}<br>${this.store.city || ''}, ${this.store.province || ''}`;
    this.marker.bindPopup(popupContent);
  }

  private updateCoordinates(lat: number, lng: number): void {
    console.log('📍 Coordinates updated:', { lat, lng });
    
    this.latitude = lat;
    this.longitude = lng;
    
    // ✅ Emit event to parent
    this.locationChange.emit({ lat, lng });
    
    // ✅ Update parent form directly
    this.updateParentForm(lat, lng);
  }

  private updateParentForm(lat: number, lng: number): void {
    let element = this.mapContainer?.nativeElement;
    while (element) {
      if (element.tagName === 'FORM') {
        const form = element;
        const latInput = form.querySelector('input[formControlName="latitude"]') as HTMLInputElement;
        const lngInput = form.querySelector('input[formControlName="longitude"]') as HTMLInputElement;
        
        if (latInput) {
          latInput.value = lat.toString();
          latInput.dispatchEvent(new Event('input'));
          latInput.dispatchEvent(new Event('change'));
        }
        if (lngInput) {
          lngInput.value = lng.toString();
          lngInput.dispatchEvent(new Event('input'));
          lngInput.dispatchEvent(new Event('change'));
        }
        break;
      }
      element = element.parentElement;
    }
  }

  // ✅ Public method to update coordinates from parent
  updateCoordinatesFromParent(lat: number, lng: number): void {
    this.latitude = lat;
    this.longitude = lng;
    this.updateMarker();
  }

  // ✅ Public method to get current coordinates
  getCoordinates(): { lat: number; lng: number } {
    return { lat: this.latitude, lng: this.longitude };
  }

  // ✅ FIXED: Get map URL with sanitizer
  getMapUrl(): SafeResourceUrl {
    if (this.latitude && this.longitude) {
      const url = `https://www.google.com/maps/embed/v1/place?key=YOUR_GOOGLE_MAPS_API_KEY&q=${this.latitude},${this.longitude}&zoom=15`;
      return this.sanitizer.bypassSecurityTrustResourceUrl(url);
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl('');
  }

  // ✅ Clean up map on destroy
  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
      this.mapInitialized = false;
      console.log('🗺️ Map destroyed');
    }
  }
}